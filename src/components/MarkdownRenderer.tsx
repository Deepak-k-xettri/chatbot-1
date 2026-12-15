import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import hljs from 'highlight.js/lib/common';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function renderHljsHtmlToReact(html: string): React.ReactNode[] {
  const tagRegex = /(<span class="([^"]+)">|<\/span>)/g;
  const stack: Array<{ className: string; children: React.ReactNode[] }> = [
    { className: '', children: [] },
  ];

  let lastIndex = 0;
  let keyCounter = 0;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(html)) !== null) {
    if (match.index > lastIndex) {
      const textChunk = decodeHtmlEntities(html.slice(lastIndex, match.index));
      stack[stack.length - 1].children.push(textChunk);
    }

    const token = match[1];
    if (token === '</span>') {
      if (stack.length > 1) {
        const finished = stack.pop()!;
        stack[stack.length - 1].children.push(
          <span key={`hl-${keyCounter++}`} className={finished.className}>
            {finished.children}
          </span>
        );
      }
    } else {
      const cls = match[2] || '';
      stack.push({ className: cls, children: [] });
    }

    lastIndex = tagRegex.lastIndex;
  }

  if (lastIndex < html.length) {
    stack[stack.length - 1].children.push(decodeHtmlEntities(html.slice(lastIndex)));
  }

  while (stack.length > 1) {
    const finished = stack.pop()!;
    stack[stack.length - 1].children.push(
      <span key={`hl-${keyCounter++}`} className={finished.className}>
        {finished.children}
      </span>
    );
  }

  return stack[0].children;
}

function sanitizeHref(href?: string): string | undefined {
  if (!href) return undefined;
  const trimmed = href.trim();
  if (/^(https?:|mailto:|#)/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

interface CodeBlockProps {
  language: string;
  code: string;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const highlightedNodes = useMemo(() => {
    try {
      const normalizedLang = language.toLowerCase();
      const result =
        normalizedLang && hljs.getLanguage(normalizedLang)
          ? hljs.highlight(code, { language: normalizedLang, ignoreIllegals: true })
          : hljs.highlightAuto(code);
      return renderHljsHtmlToReact(result.value);
    } catch {
      return [code];
    }
  }, [code, language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div className="code-block">
      <div className="code-block-header">
        <span className="code-block-lang">{language || 'text'}</span>
        <button
          type="button"
          className="code-copy-btn"
          onClick={() => void handleCopy()}
          aria-label={copied ? 'Code copied' : `Copy ${language || 'code'} snippet`}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="code-block-pre">
        <code className="hljs">{highlightedNodes}</code>
      </pre>
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = React.memo(({ content }) => {
  return (
    <div className="markdown-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href, children }) {
            const safeHref = sanitizeHref(href);
            if (!safeHref) {
              return <span>{children}</span>;
            }
            return (
              <a href={safeHref} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
          pre({ children }) {
            return <>{children}</>;
          },
          code({ className, children, ...props }) {
            const match = /language-([\w-]+)/.exec(className || '');
            const rawText = String(children).replace(/\n$/, '');
            const isBlock = Boolean(match) || rawText.includes('\n');

            if (isBlock) {
              return <CodeBlock language={match?.[1] || 'code'} code={rawText} />;
            }

            return (
              <code className="inline-code" {...props}>
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});

MarkdownRenderer.displayName = 'MarkdownRenderer';
