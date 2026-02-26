import { useEffect, useState } from "react";

interface DialogueBoxProps {
  text: string;
  isVisible: boolean;
}

export default function DialogueBox({ text, isVisible }: DialogueBoxProps) {
  const [displayedText, setDisplayedText] = useState("");
  const [isTyping, setIsTyping] = useState(true);

  useEffect(() => {
    setDisplayedText("");
    setIsTyping(true);
  }, [text]);

  useEffect(() => {
    if (!isVisible) {
      setDisplayedText("");
      setIsTyping(true);
      return;
    }

    if (displayedText.length < text.length) {
      const timer = setTimeout(() => {
        setDisplayedText(text.slice(0, displayedText.length + 1));
      }, 25);
      return () => clearTimeout(timer);
    } else {
      setIsTyping(false);
    }
  }, [displayedText, text, isVisible]);

  if (!isVisible) return null;

  return (
    <div className="card">
      <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-2 font-mono">
        Tidus says:
      </p>
      <p className="text-sm text-slate-300 leading-relaxed min-h-[4rem] font-sans">
        {displayedText}
        {isTyping && <span className="animate-pulse text-chainlink">▌</span>}
      </p>
    </div>
  );
}
