import { memo } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { SourceChip } from '../generative/SourceReference';

/** [source:id] → a fragment link the renderer turns into a citation chip. */
function linkCitations(text: string): string {
  return text.replace(
    /\[source:([a-z0-9]+(?:-[a-z0-9]+)*)\]/g,
    '[$1](#source:$1)',
  );
}

const components: Components = {
  a({ href, children }) {
    if (href?.startsWith('#source:'))
      return <SourceChip id={href.slice('#source:'.length)} />;
    return (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow">
        {children}
      </a>
    );
  },
  // Model output never gets to render images or raw HTML.
  img: () => null,
};

/**
 * Safe markdown: react-markdown does not render raw HTML (no rehype-raw), and
 * its default URL transform drops javascript: and other unsafe protocols.
 */
export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {linkCitations(text)}
      </ReactMarkdown>
    </div>
  );
});
