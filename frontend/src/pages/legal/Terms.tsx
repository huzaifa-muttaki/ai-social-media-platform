import LegalPage from '../../components/public/LegalPage';

export default function Terms() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="soon"
      sections={[
        { heading: 'Agreement', body: 'This is placeholder content. The terms governing your use of SocialAI will be published here.' },
        { heading: 'Use of the service', body: 'Placeholder — acceptable use and account responsibilities will be described in this section.' },
        { heading: 'Content', body: 'Placeholder — ownership and handling of content you publish through the product will be outlined here.' },
        { heading: 'Changes', body: 'Placeholder — how and when these terms may be updated will be described here.' },
      ]}
    />
  );
}
