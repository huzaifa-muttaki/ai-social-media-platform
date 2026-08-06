import LegalPage from '../../components/public/LegalPage';

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="soon"
      sections={[
        { heading: 'Overview', body: 'This is placeholder content. A complete privacy policy describing what data we collect and how it is used will be published here.' },
        { heading: 'Information we collect', body: 'Placeholder — details about account information, usage data, and connected social accounts will appear in this section.' },
        { heading: 'How we use information', body: 'Placeholder — how collected data supports the product experience will be described here.' },
        { heading: 'Your choices', body: 'Placeholder — the controls available to you over your data will be outlined here.' },
      ]}
    />
  );
}
