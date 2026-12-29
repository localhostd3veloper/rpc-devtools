import { DemoPlayer } from './demo-player';
import { RevealSection } from './reveal-section';
import { SectionTitle } from './section-title';

export function DemoVideo() {
  return (
    <RevealSection id="video">
      <SectionTitle>The panel in 30 seconds</SectionTitle>
      <p id="demo-video-summary" className="mt-4 max-w-copy text-pretty text-dim">
        A batched tRPC request splits into three rows, and a protobuf response gets its field names from a <code>.proto</code> file. Then a gRPC-web call
        fails behind an HTTP 200, and a live subscription fills in event by event. It has a voice-over, with subtitles if you want them.
      </p>
      <DemoPlayer describedBy="demo-video-summary" className="mt-8" />
    </RevealSection>
  );
}
