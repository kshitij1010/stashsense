import { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useNotification } from "@refinedev/core";
import { Bot, Check, NotebookPen, Send, Trash2, User } from "lucide-react";
import { geminiChat } from "../../lib/api";
import type { StashItem } from "../../lib/types";

interface Turn {
  role: "user" | "assistant";
  text: string;
  /** true once this answer has been appended to the item's notes */
  saved?: boolean;
}

/** One saved Q&A block, dated, appended below whatever the user already wrote. */
export const formatChatNote = (question: string, answer: string, when = new Date()): string => {
  const date = when.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  return `Q: ${question.trim()}\nA: ${answer.trim()}\n(from video chat, ${date})`;
};

const STARTERS = [
  "What are the main points?",
  "Give me the steps in order",
  "Are any numbers or prices mentioned?",
  "Who is this useful for?",
];

/**
 * Ask follow-up questions about a YouTube video. Gemini re-reads the video for
 * every turn with the conversation so far, so answers stay grounded in it.
 * The conversation itself lives only in this panel; individual answers can be
 * saved into the item's notes with "Save to notes".
 */
export const VideoChat: React.FC<{
  item: StashItem;
  disabled?: boolean;
  /** appends a block of text to the item's notes and stores it */
  onSaveToNotes: (block: string) => Promise<void>;
}> = ({ item, disabled, onSaveToNotes }) => {
  const { open: notify } = useNotification();
  const [savingIdx, setSavingIdx] = useState<number | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);
  const url = item.url ?? "";

  // a different video starts a fresh conversation
  useEffect(() => {
    setTurns([]);
    setError("");
    setDraft("");
  }, [item.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length, busy]);

  /** Save one answer (with the question that prompted it) into the item's notes. */
  const saveAnswer = async (answerIndex: number) => {
    const answer = turns[answerIndex];
    if (!answer || answer.role !== "assistant" || answer.saved || savingIdx !== null) return;
    // the question is the nearest user turn before this answer
    let question = "";
    for (let i = answerIndex - 1; i >= 0; i--) {
      if (turns[i].role === "user") {
        question = turns[i].text;
        break;
      }
    }
    setSavingIdx(answerIndex);
    try {
      await onSaveToNotes(formatChatNote(question || "Question about this video", answer.text));
      setTurns((t) => t.map((x, i) => (i === answerIndex ? { ...x, saved: true } : x)));
      notify?.({ type: "success", message: "Saved to notes", description: "Find it under Notes on this page." });
    } catch (e) {
      notify?.({
        type: "error",
        message: "Could not save to notes",
        description: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setSavingIdx(null);
    }
  };

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || busy || disabled) return;
    setError("");
    const history = turns;
    setTurns([...history, { role: "user", text: q }]);
    setDraft("");
    setBusy(true);
    try {
      const res = await geminiChat(url, q, history);
      if (!res.ok || !res.answer) {
        setError(res.message || "Gemini did not return an answer.");
        // drop the unanswered question so the user can retry it
        setTurns(history);
        setDraft(q);
        return;
      }
      setTurns((t) => [...t, { role: "assistant", text: res.answer as string }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reach Gemini.");
      setTurns(history);
      setDraft(q);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={1.6}>
      {turns.length === 0 && (
        <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap" }}>
          {STARTERS.map((s) => (
            <Chip
              key={s}
              label={s}
              clickable
              disabled={busy || disabled}
              onClick={() => void ask(s)}
              variant="outlined"
              sx={{ fontWeight: 600 }}
            />
          ))}
        </Box>
      )}

      {turns.length > 0 && (
        <Stack spacing={1.2} sx={{ maxHeight: 420, overflowY: "auto", pr: 0.5 }}>
          {turns.map((t, i) => (
            <Box
              key={i}
              sx={{
                display: "flex",
                gap: 1,
                alignItems: "flex-start",
                flexDirection: t.role === "user" ? "row-reverse" : "row",
              }}
            >
              <Box
                sx={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  flexShrink: 0,
                  display: "grid",
                  placeItems: "center",
                  color: "#fff",
                  ...(t.role === "user"
                    ? { bgcolor: "text.secondary" }
                    : { background: "linear-gradient(135deg,#7c3aed,#f59e0b)" }),
                }}
              >
                {t.role === "user" ? <User size={15} /> : <Bot size={15} />}
              </Box>
              <Box
                sx={{
                  px: 1.6,
                  py: 1.1,
                  borderRadius: "14px",
                  maxWidth: "86%",
                  bgcolor: t.role === "user" ? "primary.main" : "action.hover",
                  color: t.role === "user" ? "primary.contrastText" : "text.primary",
                }}
              >
                <Typography sx={{ fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{t.text}</Typography>
                {t.role === "assistant" && (
                  <Button
                    size="small"
                    color={t.saved ? "success" : "inherit"}
                    disabled={t.saved || savingIdx !== null}
                    onClick={() => void saveAnswer(i)}
                    startIcon={t.saved ? <Check size={14} /> : <NotebookPen size={14} />}
                    sx={{ mt: 0.8, ml: -0.8, fontSize: 12.5, fontWeight: 600, minHeight: 30 }}
                  >
                    {t.saved ? "Saved to notes" : savingIdx === i ? "Saving..." : "Save to notes"}
                  </Button>
                )}
              </Box>
            </Box>
          ))}
          {busy && (
            <Typography variant="caption" color="text.secondary" sx={{ pl: 4.5 }}>
              Gemini is watching the video to answer...
            </Typography>
          )}
          <div ref={endRef} />
        </Stack>
      )}

      {error && (
        <Alert severity="error" onClose={() => setError("")} sx={{ borderRadius: "12px" }}>
          {error}
        </Alert>
      )}

      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(draft);
        }}
        sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}
      >
        <TextField
          fullWidth
          size="small"
          multiline
          maxRows={4}
          value={draft}
          disabled={busy || disabled}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void ask(draft);
            }
          }}
          placeholder="Ask anything about this video"
          slotProps={{ htmlInput: { "aria-label": "Ask a question about this video" } }}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={busy || disabled || !draft.trim()}
          sx={{ minWidth: 44, height: 40, px: 1.4 }}
          aria-label="Send question"
        >
          <Send size={17} />
        </Button>
        {turns.length > 0 && (
          <IconButton aria-label="Clear conversation" disabled={busy} onClick={() => { setTurns([]); setError(""); }}>
            <Trash2 size={17} />
          </IconButton>
        )}
      </Box>
      <Typography variant="caption" color="text.secondary">
        Answers come only from the video. Each question re-reads it, so replies can take a few seconds.
      </Typography>
    </Stack>
  );
};
