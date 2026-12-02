import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ChatMessage } from '../../chat/chat-reducer';
import { AssistantRow } from './Messages';

const markdownComponents: Components = {
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
};

export function AssistantMessage({ message }: { message: ChatMessage }) {
  return (
    <AssistantRow delay={0.15}>
      <div className="markdown break-words">
        <Markdown remarkPlugins={[remarkGfm]} components={markdownComponents} skipHtml>
          {message.content}
        </Markdown>
      </div>
    </AssistantRow>
  );
}
