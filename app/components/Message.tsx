export type Notice = { kind: "error" | "info"; text: string } | null;

/** Shows the last refusal (red) or confirmation (green). */
export default function Message({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return notice.kind === "error" ? (
    <div role="alert" className="alert alert-error">
      {notice.text}
    </div>
  ) : (
    <div role="status" className="alert alert-info">
      {notice.text}
    </div>
  );
}
