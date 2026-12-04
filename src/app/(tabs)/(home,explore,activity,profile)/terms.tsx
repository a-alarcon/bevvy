import { DocPage } from '@/components/doc-page';
import { TERMS } from '@/lib/legal';

export default function TermsScreen() {
  return <DocPage title="Terms of use" sections={TERMS} />;
}
