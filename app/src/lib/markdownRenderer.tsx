import { marked } from 'marked';
import DOMPurify from 'dompurify';

export function renderMarkdown(markdown: string): string {
  const html = marked(markdown, {
    breaks: true,
    gfm: true,
  });
  return DOMPurify.sanitize(html as string);
}

export function MarkdownPreview({ content }: { content: string }) {
  const html = renderMarkdown(content);
  
  return (
    <div 
      className="prose prose-slate dark:prose-invert max-w-none p-6"
      dangerouslySetInnerHTML={{ __html: html }}
      style={{
        fontSize: '16px',
        lineHeight: '1.75',
      }}
    />
  );
}
