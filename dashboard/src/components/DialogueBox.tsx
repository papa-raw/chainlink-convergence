interface DialogueBoxProps {
  text: string;
  isVisible: boolean;
  isStreaming?: boolean;
}

/** Render basic markdown: **bold** and line breaks */
function renderMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="text-slate-100 font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export default function DialogueBox({
  text,
  isVisible,
  isStreaming = false,
}: DialogueBoxProps) {
  if (!isVisible) return null;

  return (
    <div className="card">
      <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-2 font-mono">
        Tidus says:
      </p>
      <p className="text-sm text-slate-300 leading-relaxed min-h-[4rem] font-sans">
        {text ? (
          renderMarkdown(text)
        ) : (
          <span className="text-slate-600 italic">Thinking...</span>
        )}
        {isStreaming && (
          <span className="animate-pulse text-chainlink">▌</span>
        )}
      </p>
    </div>
  );
}
