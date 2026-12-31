import React, { useMemo, useState } from 'react';
import { marked } from 'marked';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { Button } from '@/components/ui/Button';

const SAMPLE_MD = `# DevSpace IDE Notes

Write **Markdown** with tables, lists, and Java code blocks.

| Algorithm | Time | Space |
| --- | --- | --- |
| Binary Search | O(log n) | O(1) |
| Merge Sort | O(n log n) | O(n) |

\`\`\`java
public class Solution {
    public int solve(int[] nums) {
        return nums.length;
    }
}
\`\`\`
`;

export const MarkdownPreview: React.FC = () => {
  const { getActiveProject } = useWorkspaceStore();
  const project = getActiveProject();
  const readmeFile = project?.files.find((f) => f.path.toLowerCase().endsWith('readme.md'));

  const [markdown, setMarkdown] = useState(readmeFile?.content || SAMPLE_MD);

  const html = useMemo(() => {
    return marked.parse(markdown, { gfm: true, breaks: true }) as string;
  }, [markdown]);

  return (
    <div className="flex flex-col h-full space-y-2.5">
      {readmeFile && (
        <div className="flex justify-end">
          <Button variant="secondary" size="xs" onClick={() => setMarkdown(readmeFile.content)}>
            Load {readmeFile.path}
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-h-[320px]">
        <textarea
          value={markdown}
          onChange={(e) => setMarkdown(e.target.value)}
          className="h-full min-h-[300px] w-full rounded-lg border border-border-default bg-bg-primary p-3 font-mono text-xs text-text-primary focus:border-accent-primary focus:outline-none resize-none"
        />
        <div
          className="markdown-body h-full min-h-[300px] overflow-y-auto rounded-lg border border-border-subtle bg-bg-secondary p-4 text-xs text-text-primary"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </div>
  );
};
