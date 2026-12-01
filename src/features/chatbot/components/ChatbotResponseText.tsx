const bulletPattern = /^[ \t]*[-*•][ \t]+(\S.*)$/u;
const numberedPattern = /^[ \t]*(\d+)\.[ \t]+(\S.*)$/u;
const detailPattern = /^([\p{L}][\p{L}\p{N} /()_-]{0,49}):[ \t]+(\S.*)$/u;

export default function ChatbotResponseText({ text }: { text: string }) {
  const paragraphs = text.trim().split(/\r?\n(?:[ \t]*\r?\n)+/);

  return (
    <div className="space-y-3">
      {paragraphs.map((paragraph, index) => {
        const lines = paragraph.split(/\r?\n/);
        const bullets = lines.map((line) => line.match(bulletPattern));

        if (bullets.every((item) => item !== null)) {
          return (
            <ul key={index} className="list-disc space-y-1 ps-5">
              {bullets.map((item, row) => <li key={row}>{item[1]}</li>)}
            </ul>
          );
        }

        const numberedItems = lines.map((line) => line.match(numberedPattern));
        if (numberedItems.every((item) => item !== null)) {
          return (
            <ol key={index} className="list-decimal space-y-1 ps-5">
              {numberedItems.map((item, row) => (
                <li key={row} value={Number(item[1])}>{item[2]}</li>
              ))}
            </ol>
          );
        }

        const details = lines.map((line) => line.match(detailPattern));
        if (details.every((item) => item !== null)) {
          return (
            <dl key={index} className="space-y-1">
              {details.map((item, row) => (
                <div key={row}>
                  <dt className="inline font-semibold">{item[1]}:</dt>{" "}
                  <dd className="inline">{item[2]}</dd>
                </div>
              ))}
            </dl>
          );
        }

        return <p key={index} className="whitespace-pre-wrap">{paragraph}</p>;
      })}
    </div>
  );
}
