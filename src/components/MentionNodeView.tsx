// MentionNodeView.tsx
// Custom React component for rendering mentions in the Tiptap editor
// Uses inline styles to guarantee styling works in Shadow DOM

import { NodeViewWrapper } from "@tiptap/react"

type MentionNodeViewProps = {
  node: {
    attrs: {
      label: string
      id: string
    }
  }
}

export default function MentionNodeView({ node }: MentionNodeViewProps) {
  return (
    <NodeViewWrapper
      as="span"
      data-mention-id={node.attrs.id}
      style={{
        backgroundColor: "#e0e7ff",
        color: "#4f46e5",
        borderRadius: "4px",
        padding: "1px 4px",
        fontWeight: 500,
        marginRight: "2px",
        display: "inline",
      }}
    >
      @{node.attrs.label}
    </NodeViewWrapper>
  )
}
