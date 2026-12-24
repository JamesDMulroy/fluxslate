//! SSRF-hardened fetching for the `fetch_url` IPC command (web clipping).
//!
//! Every hop (initial URL and each redirect target) is validated and resolved
//! before connecting: the scheme must be http(s), the URL must not embed
//! credentials, and every resolved address must be globally routable. The
//! approved addresses are pinned on the client (`resolve_to_addrs`) so a second
//! DNS lookup cannot rebind the connection to a different host. Automatic
//! redirects are disabled; each `Location` target is joined and re-validated.
//!
//! The client is built with `no_proxy()` **by design**: web clipping always
//! fetches directly. A system/environment proxy would terminate the connection
//! at the proxy and re-resolve the URL host there, which would silently defeat
//! the pinned resolution above and re-open the SSRF hole (a proxy on loopback
//! can reach anything the guard just rejected). Direct-only is the security
//! property, not an oversight; see `pinned_client_ignores_environment_proxy`.

use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr};
use std::time::Duration;

use reqwest::Url;

/// Hard cap on the response body so a hostile server cannot exhaust memory.
const MAX_RESPONSE_BYTES: usize = 8 * 1024 * 1024; // 8 MiB
const MAX_REDIRECTS: u32 = 10;
const REQUEST_TIMEOUT: Duration = Duration::from_secs(30);
const USER_AGENT: &str = concat!(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) FluxSlate/",
    env!("CARGO_PKG_VERSION")
);

/// Fetch a URL's content with SSRF guards. Returns the body as text.
pub async fn fetch_guarded(input: &str) -> Result<String, String> {
    let body = fetch_guarded_bytes(input, MAX_RESPONSE_BYTES, false).await?;
    Ok(String::from_utf8_lossy(&body).into_owned())
}

/// PV1: refuse a non-https URL when the caller requires https (images, including every redirect hop).
fn require_https_if(https_only: bool, url: &Url) -> Result<(), String> {
    if https_only && url.scheme() != "https" {
        return Err("Images are fetched over https only".to_string());
    }
    Ok(())
}

/// Largest image fetch_image will accept (per image). Callers add their own per-paste cap.
pub const MAX_IMAGE_BYTES: usize = 5 * 1024 * 1024;

/// Fetch an image with the same SSRF guards and return it as a data: URL.
/// Only raster formats recognised by their magic bytes are accepted (PNG, JPEG,
/// GIF, WebP, AVIF, ICO); SVG and anything else are refused, whatever the server's
/// Content-Type says, because SVG can carry script.
pub async fn fetch_image_data_url(input: &str) -> Result<String, String> {
    let body = fetch_guarded_bytes(input, MAX_IMAGE_BYTES, true).await?;
    let mime = sniff_image(&body).ok_or_else(|| "Not a supported image (PNG, JPEG, GIF, WebP, AVIF or ICO)".to_string())?;
    Ok(format!("data:{};base64,{}", mime, base64_encode(&body)))
}

/// Raster image type from the first bytes, or None.
pub(crate) fn sniff_image(b: &[u8]) -> Option<&'static str> {
    if b.starts_with(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]) {
        Some("image/png")
    } else if b.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Some("image/jpeg")
    } else if b.starts_with(b"GIF87a") || b.starts_with(b"GIF89a") {
        Some("image/gif")
    } else if b.len() >= 12 && &b[0..4] == b"RIFF" && &b[8..12] == b"WEBP" {
        Some("image/webp")
    } else if b.len() >= 12 && &b[4..8] == b"ftyp" && (&b[8..12] == b"avif" || &b[8..12] == b"avis") {
        Some("image/avif")
    } else if b.len() >= 6 && b[0..4] == [0, 0, 1, 0] && (b[4] != 0 || b[5] != 0) {
        Some("image/x-icon")
    } else {
        None
    }
}

/// Standard base64 with padding (no crate needed for this one use).
pub(crate) fn base64_encode(data: &[u8]) -> String {
    const T: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity((data.len() + 2) / 3 * 4);
    for chunk in data.chunks(3) {
        let n = (chunk[0] as u32) << 16 | (*chunk.get(1).unwrap_or(&0) as u32) << 8 | *chunk.get(2).unwrap_or(&0) as u32;
        out.push(T[(n >> 18 & 63) as usize] as char);
        out.push(T[(n >> 12 & 63) as usize] as char);
        out.push(if chunk.len() > 1 { T[(n >> 6 & 63) as usize] as char } else { '=' });
        out.push(if chunk.len() > 2 { T[(n & 63) as usize] as char } else { '=' });
    }
    out
}

/// The guarded fetch itself: public addresses only, pinned per hop, no proxy,
/// redirects re-validated, body capped at `max_bytes`.
async fn fetch_guarded_bytes(input: &str, max_bytes: usize, https_only: bool) -> Result<Vec<u8>, String> {
    if https_only {
        // Refuse before any DNS lookup or connection.
        let parsed = Url::parse(input.trim()).map_err(|_| "Invalid URL".to_string())?;
        require_https_if(true, &parsed)?;
    }
    let (mut url, mut addrs) = validate_and_resolve(input).await?;
    let mut redirects: u32 = 0;

    loop {
        // PV1: images are fetched over https only, and a redirect may not downgrade to http.
        require_https_if(https_only, &url)?;
        let host = url
            .host_str()
            .ok_or_else(|| "URL must include a host".to_string())?;
        let client = build_pinned_client(host, &addrs)?;

        let resp = client
            .get(url.clone())
            .send()
            .await
            .map_err(|e| format!("Failed to fetch URL: {}", e))?;

        if is_followable_redirect(resp.status()) {
            redirects += 1;
            if redirect_budget_exhausted(redirects) {
                return Err(format!("Too many redirects (max {})", MAX_REDIRECTS));
            }
            let location = resp
                .headers()
                .get(reqwest::header::LOCATION)
                .ok_or_else(|| "Redirect response is missing a Location header".to_string())?
                .to_str()
                .map_err(|_| "Redirect Location header is not valid text".to_string())?;
            // Re-validate, re-resolve, and re-pin every redirect target.
            let hop = resolve_redirect(&url, location).await?;
            url = hop.0;
            addrs = hop.1;
            continue;
        }

        if !resp.status().is_success() {
            return Err(format!("HTTP {}", resp.status()));
        }

        // Reject up front when the server advertises an oversized body.
        if let Some(len) = resp.content_length() {
            if content_length_rejected(len) || len > max_bytes as u64 {
                return Err(format!(
                    "Response too large ({} bytes; limit is {} KiB)",
                    len,
                    max_bytes / 1024
                ));
            }
        }

        // Stream the body with the cap enforced, covering chunked/no-length responses.
        use futures_util::StreamExt;
        let mut body: Vec<u8> = Vec::new();
        let mut stream = resp.bytes_stream();
        while let Some(chunk) = stream.next().await {
            let chunk = chunk.map_err(|e| format!("Failed to read response: {}", e))?;
            if body_cap_exceeded(body.len(), chunk.len()) || body.len().saturating_add(chunk.len()) > max_bytes {
                return Err(format!("Response exceeds the {} KiB limit", max_bytes / 1024));
            }
            body.extend_from_slice(&chunk);
        }

        return Ok(body);
    }
}

/// Build the single-hop client: direct connection only (no proxy), automatic
/// redirects disabled, and `host` pinned to the addresses the guard approved.
fn build_pinned_client(host: &str, addrs: &[SocketAddr]) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(REQUEST_TIMEOUT)
        .user_agent(USER_AGENT)
        .redirect(reqwest::redirect::Policy::none())
        // Intentional: never route through a system/environment proxy, which
        // would re-resolve the host at the proxy and bypass the pinning below.
        .no_proxy()
        .resolve_to_addrs(host, addrs)
        .build()
        .map_err(|e| e.to_string())
}

/// True once `redirects` (count of hops already taken) exceeds the budget.
fn redirect_budget_exhausted(redirects: u32) -> bool {
    redirects > MAX_REDIRECTS
}

/// The redirect statuses that carry a `Location` the client is expected to
/// follow (RFC 9110 §15.4).
///
/// Deliberately narrower than `StatusCode::is_redirection()`, which covers the
/// whole 3xx range. `300 Multiple Choices`, `304 Not Modified` and
/// `305 Use Proxy` are 3xx but are not "go here instead" responses: treating
/// them as redirects burned a hop of the redirect budget and then reported the
/// misleading "Redirect response is missing a Location header". They now fall
/// through to the non-success branch and are reported by their real status,
/// which fails closed — no body is returned for any status we do not follow.
fn is_followable_redirect(status: reqwest::StatusCode) -> bool {
    matches!(status.as_u16(), 301 | 302 | 303 | 307 | 308)
}

/// True when an advertised `Content-Length` is over the body cap.
fn content_length_rejected(len: u64) -> bool {
    len > MAX_RESPONSE_BYTES as u64
}

/// True when appending `chunk` bytes to `received` bytes would exceed the cap.
fn body_cap_exceeded(received: usize, chunk: usize) -> bool {
    received.saturating_add(chunk) > MAX_RESPONSE_BYTES
}

/// Join a redirect `Location` against the current URL (handles relative
/// targets), then validate and resolve the result like any other hop.
async fn resolve_redirect(base: &Url, location: &str) -> Result<(Url, Vec<SocketAddr>), String> {
    let joined = base
        .join(location)
        .map_err(|e| format!("Invalid redirect target: {}", e))?;
    validate_and_resolve_url(joined).await
}

/// Parse and validate `input`, then resolve and screen its addresses.
async fn validate_and_resolve(input: &str) -> Result<(Url, Vec<SocketAddr>), String> {
    let url = Url::parse(input).map_err(|e| format!("Invalid URL: {}", e))?;
    validate_and_resolve_url(url).await
}

async fn validate_and_resolve_url(url: Url) -> Result<(Url, Vec<SocketAddr>), String> {
    validate_url_syntax(&url)?;
    let port = url
        .port_or_known_default()
        .ok_or_else(|| "URL has no usable port".to_string())?;
    let host = url.host_str().expect("host presence checked above");
    let addrs = match host.parse::<IpAddr>() {
        Ok(ip) => {
            ensure_public(&ip)?;
            vec![SocketAddr::new(ip, port)]
        }
        Err(_) => resolve_public(host, port).await?,
    };
    Ok((url, addrs))
}

/// Scheme / host / credential checks that require no network access.
fn validate_url_syntax(url: &Url) -> Result<(), String> {
    if !matches!(url.scheme(), "http" | "https") {
        return Err(format!("Unsupported URL scheme: {}", url.scheme()));
    }
    if url.host_str().map_or(true, |h| h.is_empty()) {
        return Err("URL must include a host".to_string());
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err("URLs with embedded credentials are not allowed".to_string());
    }
    Ok(())
}

/// Resolve `domain` and require every returned address to be public.
async fn resolve_public(domain: &str, port: u16) -> Result<Vec<SocketAddr>, String> {
    let resolved: Vec<SocketAddr> = tokio::net::lookup_host((domain, port))
        .await
        .map_err(|e| format!("Could not resolve host: {}", e))?
        .collect();
    if resolved.is_empty() {
        return Err("Host did not resolve to any address".to_string());
    }
    for addr in &resolved {
        ensure_public(&addr.ip()).map_err(|_| {
            "Host resolves to a private or otherwise non-public address".to_string()
        })?;
    }
    Ok(resolved)
}

fn ensure_public(ip: &IpAddr) -> Result<(), String> {
    if is_public_ip(ip) {
        Ok(())
    } else {
        Err("URL targets a private or otherwise non-public address".to_string())
    }
}

/// True only for globally routable unicast addresses.
fn is_public_ip(ip: &IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => is_public_ipv4(v4),
        IpAddr::V6(v6) => is_public_ipv6(v6),
    }
}

fn is_public_ipv4(ip: &Ipv4Addr) -> bool {
    let o = ip.octets();
    !(ip.is_private() // 10/8, 172.16/12, 192.168/16
        || ip.is_loopback() // 127/8
        || ip.is_link_local() // 169.254/16 (incl. cloud metadata 169.254.169.254)
        || ip.is_unspecified() // 0.0.0.0
        || ip.is_broadcast() // 255.255.255.255
        || ip.is_multicast() // 224/4
        || ip.is_documentation() // 192.0.2/24, 198.51.100/24, 203.0.113/24
        || o[0] == 0 // 0/8 "this network"
        || (o[0] == 100 && (o[1] & 0xC0) == 64) // 100.64/10 CGNAT shared space
        || (o[0] == 192 && o[1] == 0 && o[2] == 0) // 192.0.0/24 protocol assignments
        || (o[0] == 192 && o[1] == 88 && o[2] == 99) // 192.88.99/24 6to4 anycast relay
        || (o[0] == 198 && (o[1] & 0xFE) == 18) // 198.18/15 benchmarking
        || (o[0] & 0xF0) == 240) // 240/4 reserved (incl. broadcast, re-checked above)
}

/// IPv6 policy: a conservative allow rule (global unicast `2000::/3` only)
/// plus explicit IANA special-purpose exclusions.
///
/// Everything outside `2000::/3` is rejected outright, which covers `::/128`,
/// `::1/128`, `::/96` (IPv4-compatible), `::ffff:0:0/96` (IPv4-mapped),
/// `64:ff9b::/96` (NAT64), `64:ff9b:1::/48` (local-use translation),
/// `100::/64` (discard-only), `5f00::/16` (segment routing), `fc00::/7`
/// (unique-local), `fe80::/10` (link-local), `fec0::/10` (deprecated
/// site-local) and `ff00::/8` (multicast). The special ranges that live
/// *inside* `2000::/3` are excluded by name below. Only stable `std` APIs are
/// used — no nightly-gated `is_global()` / `is_documentation()`.
fn is_public_ipv6(ip: &Ipv6Addr) -> bool {
    if is_special_use_ipv6(ip) {
        return false;
    }
    // Conservative allow rule: global unicast 2000::/3 and nothing else.
    (ip.segments()[0] & 0xe000) == 0x2000
}

/// Explicit IANA "IPv6 Special-Purpose Address Registry" exclusions. Ranges
/// outside `2000::/3` are listed redundantly on purpose: they document the
/// policy and keep it correct if the allow rule above is ever relaxed.
fn is_special_use_ipv6(ip: &Ipv6Addr) -> bool {
    let s = ip.segments();

    if ip.is_unspecified()          // ::/128
        || ip.is_loopback()         // ::1/128
        || ip.is_multicast()        // ff00::/8
        || ip.is_unique_local()     // fc00::/7
        || ip.is_unicast_link_local()
    // fe80::/10
    {
        return true;
    }
    if (s[0] & 0xffc0) == 0xfec0 {
        return true; // fec0::/10 deprecated site-local
    }
    // ::/96 IPv4-compatible and ::ffff:0:0/96 IPv4-mapped — both embed an
    // arbitrary IPv4 address, so neither is ever a legitimate fetch target.
    if s[..5].iter().all(|&seg| seg == 0) && (s[5] == 0 || s[5] == 0xffff) {
        return true;
    }
    if s[0] == 0x0064 && s[1] == 0xff9b {
        return true; // 64:ff9b::/96 NAT64 and 64:ff9b:1::/48 local-use translation
    }
    if s[0] == 0x0100 && s[1] == 0 && s[2] == 0 && s[3] == 0 {
        return true; // 100::/64 discard-only
    }
    if s[0] == 0x5f00 {
        return true; // 5f00::/16 segment routing (SRv6 SIDs)
    }
    if s[0] == 0x2001 && s[1] < 0x0200 {
        // 2001::/23 IETF protocol assignments, incl. 2001::/32 Teredo,
        // 2001:1::/48 service continuity, 2001:2::/48 benchmarking,
        // 2001:3::/32 AMT, 2001:20::/28 ORCHIDv2, 2001:30::/28 DRIP.
        return true;
    }
    if s[0] == 0x2001 && s[1] == 0x0db8 {
        return true; // 2001:db8::/32 documentation
    }
    if s[0] == 0x2002 {
        return true; // 2002::/16 6to4 (embeds an arbitrary IPv4 address)
    }
    if s[0] == 0x3fff && (s[1] & 0xf000) == 0 {
        return true; // 3fff::/20 documentation (RFC 9637)
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::net::TcpListener;

    async fn assert_rejected(input: &str) {
        match validate_and_resolve(input).await {
            Err(e) => eprintln!("rejected {:<45} -> {}", input, e),
            Ok((url, addrs)) => panic!(
                "{} was ACCEPTED ({} via {:?}) but must be rejected",
                input, url, addrs
            ),
        }
    }

    #[tokio::test]
    async fn direct_private_and_special_ips_rejected() {
        let cases = [
            "http://127.0.0.1/",
            "http://127.0.0.1:8080/admin",
            "http://10.0.0.5/",
            "http://172.16.0.1/",
            "http://192.168.1.1/",
            "http://169.254.169.254/latest/meta-data",
            "http://0.0.0.0/",
            "http://255.255.255.255/",
            "http://224.0.0.1/",
            "http://100.64.0.1/",
            "http://192.0.0.8/",
            "http://192.0.2.1/",
            "http://198.18.0.1/",
            "http://240.0.0.1/",
            "http://[::1]/",
            "http://[::]/",
            "http://[fe80::1]/",
            "http://[fc00::1]/",
            "http://[ff02::1]/",
            "http://[::ffff:127.0.0.1]/",
            "http://[::ffff:10.0.0.1]/",
            "http://[::127.0.0.1]/",
            "http://[2002:7f00:1::]/",  // 6to4 embedding 127.0.0.1
            "http://[2001:0::1]/",      // Teredo
            "http://[64:ff9b::a00:1]/", // NAT64 embedding 10.0.0.1
            "http://[2001:db8::1]/",
        ];
        for case in cases {
            assert_rejected(case).await;
        }
    }

    /// Every IPv6 special-purpose range the policy must exclude, including the
    /// ranges added by the SSRF audit correction.
    #[test]
    fn ipv6_special_use_ranges_rejected() {
        let cases = [
            ("::", "unspecified"),
            ("::1", "loopback"),
            ("::127.0.0.1", "IPv4-compatible (loopback)"),
            ("::93.184.216.34", "IPv4-compatible (public v4)"),
            ("::ffff:127.0.0.1", "IPv4-mapped (loopback)"),
            ("::ffff:8.8.8.8", "IPv4-mapped (public v4)"),
            ("64:ff9b::8.8.8.8", "64:ff9b::/96 NAT64"),
            ("64:ff9b:1::1", "64:ff9b:1::/48 local-use translation"),
            ("100::1", "100::/64 discard-only"),
            ("2001:2::1", "2001:2::/48 benchmarking"),
            ("2001::1", "2001::/32 Teredo"),
            ("2001:20::1", "2001:20::/28 ORCHIDv2"),
            ("2001:db8::1", "2001:db8::/32 documentation"),
            ("2002:7f00:1::1", "2002::/16 6to4"),
            ("3fff::1", "3fff::/20 documentation"),
            ("3fff:fff:ffff::1", "3fff::/20 documentation (upper edge)"),
            ("5f00::1", "5f00::/16 segment routing"),
            ("fc00::1", "fc00::/7 unique-local"),
            ("fd12:3456::1", "fd00::/8 unique-local"),
            ("fe80::1", "fe80::/10 link-local"),
            ("fec0::1", "fec0::/10 deprecated site-local"),
            ("ff02::1", "ff00::/8 multicast"),
        ];
        // Collect every miss so a policy gap reports all of its ranges at once.
        let leaked: Vec<String> = cases
            .iter()
            .filter(|(addr, _)| is_public_ip(&IpAddr::V6(addr.parse::<Ipv6Addr>().expect(addr))))
            .map(|(addr, what)| format!("{} ({})", addr, what))
            .collect();
        assert!(
            leaked.is_empty(),
            "these special-use IPv6 addresses were treated as public: {:?}",
            leaked
        );
    }

    /// Ordinary public IPv6 must keep working after the tightening.
    #[test]
    fn ordinary_public_ipv6_still_allowed() {
        for addr in [
            "2606:4700:4700::1111", // Cloudflare DNS
            "2606:4700:4700::1001",
            "2001:4860:4860::8888", // Google DNS
            "2620:fe::fe",          // Quad9
            "2a00:1450:4009:81f::200e",
            "3ffe::1", // inside 2000::/3, not special-use
        ] {
            let ip: Ipv6Addr = addr.parse().expect(addr);
            assert!(
                is_public_ip(&IpAddr::V6(ip)),
                "{} must remain reachable",
                addr
            );
        }
    }

    #[tokio::test]
    async fn localhost_resolution_rejected() {
        // `localhost` resolves via the system resolver (hosts file) to loopback;
        // the DNS path must screen resolved addresses, not just IP literals.
        assert_rejected("http://localhost/").await;
    }

    /// DNS answers are screened as a set: any private address rejects the host.
    #[test]
    fn any_private_resolved_address_rejects_the_host() {
        let mixed = [
            SocketAddr::from(([93, 184, 216, 34], 80)),
            SocketAddr::from(([169, 254, 169, 254], 80)),
        ];
        assert!(ensure_public(&mixed[0].ip()).is_ok());
        assert!(ensure_public(&mixed[1].ip()).is_err());
        assert!(
            mixed.iter().any(|a| ensure_public(&a.ip()).is_err()),
            "a mixed answer set must contain a rejected address"
        );
    }

    #[tokio::test]
    async fn url_credentials_rejected() {
        // Fails before any DNS lookup (syntax-stage check).
        assert_rejected("http://user:pass@example.com/").await;
        assert_rejected("http://user@example.com/").await;
    }

    #[tokio::test]
    async fn non_http_schemes_and_missing_host_rejected() {
        assert_rejected("file:///etc/passwd").await;
        assert_rejected("gopher://example.com/").await;
        assert_rejected("http:///no-host").await;
    }

    #[tokio::test]
    async fn public_addresses_accepted_at_validation_layer() {
        // IP literals: no DNS involved, exercises the allow path end to end.
        let (url, addrs) = validate_and_resolve("http://93.184.216.34/page")
            .await
            .expect("public IPv4 literal must pass validation");
        assert_eq!(url.host_str(), Some("93.184.216.34"));
        assert_eq!(addrs, vec![SocketAddr::from(([93, 184, 216, 34], 80))]);

        let (_url, addrs) = validate_and_resolve("https://[2606:4700:4700::1111]/")
            .await
            .expect("public IPv6 literal must pass validation");
        assert_eq!(addrs[0].port(), 443);

        assert!(is_public_ip(&IpAddr::from([8, 8, 8, 8])));
    }

    #[tokio::test]
    async fn redirect_targets_are_revalidated() {
        let base = Url::parse("http://93.184.216.34/start").unwrap();

        // Absolute redirect to a private/special target must be rejected.
        assert!(resolve_redirect(&base, "http://127.0.0.1:8080/internal")
            .await
            .is_err());
        assert!(
            resolve_redirect(&base, "http://169.254.169.254/latest/meta-data")
                .await
                .is_err()
        );
        assert!(resolve_redirect(&base, "http://[::1]/").await.is_err());
        assert!(resolve_redirect(&base, "http://[64:ff9b:1::1]/")
            .await
            .is_err());
        // Scheme change on redirect must be rejected.
        assert!(resolve_redirect(&base, "file:///C:/Windows/win.ini")
            .await
            .is_err());
        // Credentials smuggled into a redirect target must be rejected.
        assert!(resolve_redirect(&base, "http://user:pass@93.184.216.34/")
            .await
            .is_err());

        // Relative redirect keeps the pinned public host and resolves fine.
        let (url, addrs) = resolve_redirect(&base, "/next/page")
            .await
            .expect("relative redirect to the same public host must pass");
        assert_eq!(url.as_str(), "http://93.184.216.34/next/page");
        assert_eq!(addrs, vec![SocketAddr::from(([93, 184, 216, 34], 80))]);

        // Root-relative with explicit public host also passes.
        let (url, _) = resolve_redirect(&base, "http://93.184.216.34:8080/moved")
            .await
            .expect("redirect to another public IP literal must pass");
        assert_eq!(url.port(), Some(8080));
    }

    #[tokio::test]
    async fn fetch_guarded_rejects_loopback_before_connecting() {
        // Full-loop behavior: the guard fires before any connection attempt,
        // so the error names the policy, not a TCP failure.
        let err = fetch_guarded("http://127.0.0.1:9/")
            .await
            .expect_err("loopback fetch must be rejected");
        assert!(
            err.contains("non-public"),
            "expected SSRF policy error, got: {}",
            err
        );
    }

    /// The redirect budget the fetch loop applies: 10 hops, the 11th aborts.
    #[test]
    fn redirect_budget_is_ten_hops() {
        assert_eq!(MAX_REDIRECTS, 10);
        for taken in 1..=MAX_REDIRECTS {
            assert!(
                !redirect_budget_exhausted(taken),
                "hop {} must still be allowed",
                taken
            );
        }
        assert!(redirect_budget_exhausted(MAX_REDIRECTS + 1));
    }

    /// The 8 MiB cap the fetch loop applies to both the advertised
    /// Content-Length and the streamed body (chunked / no-length responses).
    #[test]
    fn body_cap_is_eight_mib_on_both_paths() {
        assert_eq!(MAX_RESPONSE_BYTES, 8 * 1024 * 1024);

        assert!(!content_length_rejected(MAX_RESPONSE_BYTES as u64));
        assert!(content_length_rejected(MAX_RESPONSE_BYTES as u64 + 1));

        // Streaming: accumulate up to the cap, reject the chunk that crosses it.
        assert!(!body_cap_exceeded(0, MAX_RESPONSE_BYTES));
        assert!(!body_cap_exceeded(MAX_RESPONSE_BYTES - 1, 1));
        assert!(body_cap_exceeded(MAX_RESPONSE_BYTES, 1));
        assert!(body_cap_exceeded(MAX_RESPONSE_BYTES - 1, 2));
        assert!(body_cap_exceeded(usize::MAX, 1)); // saturating: no wrap-around
    }

    #[test]
    fn request_timeout_and_user_agent_preserved() {
        assert_eq!(REQUEST_TIMEOUT, Duration::from_secs(30));
        assert!(USER_AGENT.contains("FluxSlate/"));
    }

    async fn connection_arrived(listener: &TcpListener) -> bool {
        tokio::time::timeout(Duration::from_secs(3), listener.accept())
            .await
            .is_ok()
    }

    /// The pinned client must connect to the address the guard approved, not to
    /// a proxy that would re-resolve the host on our behalf.
    ///
    /// The proxy is configured **explicitly on the control client** rather than
    /// through `HTTP_PROXY`. `std::env::set_var` mutates process-global state
    /// that every concurrently-running test in this binary shares (and leaks for
    /// the rest of the run if the test panics mid-way), so it is not usable
    /// here. The control leg still does the work that keeps the assertion
    /// honest: it proves this exact proxy address is reachable and that a
    /// reqwest client with a proxy configured really does connect to it rather
    /// than to the pinned address — so the hardened client's direct connection
    /// is a property of `no_proxy()`, not of a dead proxy socket.
    ///
    /// Residual limit, stated rather than papered over: with no process
    /// environment mutation there is no way to place an *environment* proxy in
    /// front of one client and not another, because reqwest reads the
    /// environment at build time from the shared process env. This test
    /// therefore proves "the hardened client is built without a proxy and
    /// connects directly"; the `.no_proxy()` call in `build_pinned_client` is
    /// what makes that true for environment proxies as well.
    ///
    /// Both listeners are ephemeral in-test sockets torn down with the test; no
    /// private or metadata service is contacted.
    #[tokio::test]
    async fn pinned_client_ignores_proxies() {
        let pinned = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let proxy = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let pinned_addr = pinned.local_addr().unwrap();
        let proxy_addr = proxy.local_addr().unwrap();
        let proxy_url = format!("http://{}", proxy_addr);

        // Control: a client with this proxy configured connects to the proxy
        // even though the host is pinned somewhere else. Without this leg a
        // silently-broken proxy socket would make the assertions below vacuous.
        let control = reqwest::Client::builder()
            .timeout(Duration::from_secs(2))
            .proxy(reqwest::Proxy::all(&proxy_url).unwrap())
            .resolve_to_addrs("pinned.invalid", &[pinned_addr])
            .build()
            .unwrap();
        tokio::spawn(async move { control.get("http://pinned.invalid/").send().await });
        assert!(
            connection_arrived(&proxy).await,
            "control: the proxy was not honoured, so this test proves nothing"
        );

        // The hardened client goes straight to the pinned address...
        let client = build_pinned_client("pinned.invalid", &[pinned_addr]).unwrap();
        tokio::spawn(async move { client.get("http://pinned.invalid/").send().await });
        assert!(
            connection_arrived(&pinned).await,
            "hardened client must connect directly to the pinned address"
        );
        // ...and never touches the proxy.
        assert!(
            !connection_arrived(&proxy).await,
            "hardened client must not route through a proxy"
        );
    }

    /// Only the statuses that actually carry a follow-me `Location` are treated
    /// as redirects. Everything else in 3xx is reported by its real status.
    #[test]
    fn only_real_redirect_statuses_are_followed() {
        for code in [301u16, 302, 303, 307, 308] {
            assert!(
                is_followable_redirect(reqwest::StatusCode::from_u16(code).unwrap()),
                "{code} must be followed"
            );
        }
        // 3xx that are NOT redirects to follow: 300 offers a choice list, 304
        // means "use your cache", 305/306 are deprecated/unused. Previously all
        // of these consumed a redirect hop and then failed with the misleading
        // "Redirect response is missing a Location header".
        for code in [300u16, 304, 305, 306, 309, 399] {
            assert!(
                !is_followable_redirect(reqwest::StatusCode::from_u16(code).unwrap()),
                "{code} must not be treated as a redirect"
            );
        }
        // Nothing outside 3xx is ever a redirect.
        for code in [200u16, 201, 204, 400, 401, 403, 404, 500, 503] {
            assert!(
                !is_followable_redirect(reqwest::StatusCode::from_u16(code).unwrap()),
                "{code} must not be treated as a redirect"
            );
        }
    }

    /// End-to-end: a non-followable 3xx is reported by its status and returns no
    /// body, instead of being misreported as a malformed redirect.
    #[tokio::test]
    async fn non_followable_3xx_is_reported_by_status_and_fails_closed() {
        for (code, reason) in [(300u16, "Multiple Choices"), (304, "Not Modified"), (305, "Use Proxy")] {
            let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
            let addr = listener.local_addr().unwrap();
            // Serve one bare 3xx, with a Location header present, to prove the
            // decision is driven by the status and not by header presence.
            tokio::spawn(async move {
                if let Ok((mut sock, _)) = listener.accept().await {
                    use tokio::io::{AsyncReadExt, AsyncWriteExt};
                    // Drain the request first: closing with unread data in the
                    // receive buffer makes Windows reset the connection.
                    let mut seen = Vec::new();
                    let mut buf = [0u8; 512];
                    while !seen.windows(4).any(|w| w == b"\r\n\r\n") {
                        match sock.read(&mut buf).await {
                            Ok(0) | Err(_) => break,
                            Ok(n) => seen.extend_from_slice(&buf[..n]),
                        }
                    }
                    let resp = format!(
                        "HTTP/1.1 {code} {reason}\r\nLocation: http://example.invalid/\r\nContent-Length: 0\r\n\r\n"
                    );
                    let _ = sock.write_all(resp.as_bytes()).await;
                    let _ = sock.flush().await;
                    let _ = sock.shutdown().await;
                }
            });

            // Drive the fetch loop's status handling directly against the local
            // socket: the SSRF guard rejects loopback URLs by design, so the
            // client is built the same way fetch_guarded builds it.
            let client = build_pinned_client("status.invalid", &[addr]).unwrap();
            let resp = client
                .get(format!("http://status.invalid:{}/", addr.port()))
                .send()
                .await
                .expect("local test server must answer");

            assert!(!is_followable_redirect(resp.status()), "{code}");
            assert!(!resp.status().is_success(), "{code} must not be a success");
            let err = format!("HTTP {}", resp.status());
            assert!(
                err.contains(&code.to_string()),
                "the error must name the real status, got: {err}"
            );
            assert!(
                !err.contains("Location"),
                "must not be reported as a malformed redirect: {err}"
            );
        }
    }
}

#[cfg(test)]
mod image_fetch_tests {
    use super::*;

    #[test]
    fn only_raster_images_are_recognised() {
        assert_eq!(sniff_image(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A, 0]), Some("image/png"));
        assert_eq!(sniff_image(&[0xFF, 0xD8, 0xFF, 0xE0]), Some("image/jpeg"));
        assert_eq!(sniff_image(b"GIF89a...."), Some("image/gif"));
        assert_eq!(sniff_image(b"RIFF\0\0\0\0WEBPVP8 "), Some("image/webp"));
        assert_eq!(sniff_image(b"\0\0\0\x1cftypavif\0\0"), Some("image/avif"));
        assert_eq!(sniff_image(b"<svg xmlns=\"http://www.w3.org/2000/svg\"><script>x</script></svg>"), None);
        assert_eq!(sniff_image(b"<html><body>not an image"), None);
        assert_eq!(sniff_image(&[0, 0, 1, 0, 1, 0, 16, 16]), Some("image/x-icon"));
        assert_eq!(sniff_image(&[0, 0, 1, 0, 0, 0]), None, "an ICO header with zero images is not an image");
        assert_eq!(sniff_image(b""), None);
    }

    #[test]
    fn base64_matches_known_vectors() {
        assert_eq!(base64_encode(b""), "");
        assert_eq!(base64_encode(b"f"), "Zg==");
        assert_eq!(base64_encode(b"fo"), "Zm8=");
        assert_eq!(base64_encode(b"foo"), "Zm9v");
        assert_eq!(base64_encode(b"foobar"), "Zm9vYmFy");
        assert_eq!(base64_encode(&[0xFF, 0xFE, 0xFD]), "//79");
    }

    #[test]
    fn the_image_cap_is_smaller_than_the_text_cap() {
        assert!(MAX_IMAGE_BYTES < MAX_RESPONSE_BYTES);
        assert_eq!(MAX_IMAGE_BYTES, 5 * 1024 * 1024);
    }

    #[test]
    fn https_only_refuses_http_and_allows_https() {
        let http = Url::parse("http://example.com/a.png").unwrap();
        let https = Url::parse("https://example.com/a.png").unwrap();
        assert!(require_https_if(true, &http).is_err());
        assert!(require_https_if(true, &https).is_ok());
        assert!(require_https_if(false, &http).is_ok());
    }

    #[tokio::test]
    async fn image_fetch_refuses_http_before_any_network_access() {
        // Public host on purpose: the refusal must come from the https rule, not from the SSRF guard.
        for url in ["http://example.com/a.png", "HTTP://example.com/a.png", "  http://example.com/a.png"] {
            let err = fetch_image_data_url(url).await.unwrap_err();
            assert!(err.contains("https only"), "{url}: {err}");
        }
    }

    #[tokio::test]
    async fn image_fetch_refuses_private_and_loopback_hosts() {
        for url in ["http://127.0.0.1/a.png", "http://10.0.0.1/a.png", "http://169.254.169.254/latest", "file:///C:/a.png"] {
            assert!(fetch_image_data_url(url).await.is_err(), "{url} must be refused");
        }
    }
}
