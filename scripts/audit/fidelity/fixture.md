# Pandoc Fidelity Fixture

## Heading levels

# H1 line
## H2 line
### H3 line
#### H4 line
##### H5 line
###### H6 line

## Inline emphasis

This sentence has **bold**, *italic*, ***bold italic***, `inline code`,
~~strikethrough~~, and a [link to example](https://example.com).

## Lists

### Unordered
- Item one
- Item two
  - Nested under item two
  - Another nested
- Item three

### Ordered
1. First
2. Second
   1. Sub one
   2. Sub two
3. Third

### Task
- [ ] Open task
- [x] Closed task

## Blockquote

> A short quote across one line.
>
> A second paragraph inside the same quote.

## Code

A fenced block with a language hint:

```python
def add(a, b):
    return a + b
```

A fenced block with no language:

```
plain text
```

## Tables

| Col A | Col B | Col C |
|-------|------:|:-----:|
| left  |   42  |  ok   |
| more  |  100  |  no   |

## Links and images

An image (alt text) ![placeholder image](placeholder.png "title").

A reference link [like this][ref].

[ref]: https://example.com/ref

## Math

Inline math: $E = mc^2$.

Display math:

$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$

## Horizontal rule

---

## Footnotes

This sentence has a footnote.[^1]

[^1]: The footnote body.

## Final paragraph

A final paragraph to verify trailing newline handling.
