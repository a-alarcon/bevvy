import { DocPage } from '@/components/doc-page';
import { PRIVACY } from '@/lib/legal';

export default function PrivacyScreen() {
  return <DocPage title="Privacy policy" sections={PRIVACY} />;
}
