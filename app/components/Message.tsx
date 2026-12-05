export type Notice = { kind: "error" | "info"; text: string } | null;

/** Shows the last refusal or confirmation message. */
export default function Message({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return (
    <p role={notice.kind === "error" ? "alert" : "status"}>
      <strong>{notice.kind === "error" ? "Error: " : ""}</strong>
      {notice.text}
    </p>
  );
}
