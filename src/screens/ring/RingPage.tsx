import { useNav } from '../../store/nav';
import { RingEditor } from './RingEditor';

export function RingPage() {
  return <RingEditor onClose={useNav((s) => s.back)} />;
}
