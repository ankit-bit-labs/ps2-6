import { useState, useEffect } from 'react';
import { CheckCircleIcon, GlobeIcon, InfoIcon } from '../../components/ps2/ConsumerIcons.jsx';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../../services/consumerTranslations.js';

export default function LanguagePage({ language, onSaveLanguage, t }) {
  const [selected, setSelected] = useState(language);

  useEffect(() => {
    setSelected(language);
  }, [language]);

  const previewT = TRANSLATIONS[selected] || TRANSLATIONS.en;

  const handleSave = () => {
    onSaveLanguage(selected);
  };

  return (
    <div className="page-stack animate-page">
      <div>
        <h2 className="section-title" style={{ fontSize: '1.35rem' }}>
          {t.language.title}
        </h2>
        <p className="section-desc">{t.language.subtitle}</p>
      </div>

      <section className="language-grid" role="radiogroup" aria-label={t.language.title}>
        {SUPPORTED_LANGUAGES.map((lang) => {
          const isSelected = selected === lang.code;
          const isActiveSaved = language === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              role="radio"
              aria-checked={isSelected}
              className={`lang-option ${isSelected ? 'selected' : ''}`}
              onClick={() => setSelected(lang.code)}
            >
              <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="kpi-icon" style={{ width: '36px', height: '36px' }}>
                  <GlobeIcon size={18} />
                </span>
                {isActiveSaved && (
                  <span className="status-inline normal" style={{ fontSize: '0.78rem' }}>
                    <CheckCircleIcon size={15} />
                    {t.language.selectedBadge}
                  </span>
                )}
              </div>

              <div>
                <div className="lang-native">{lang.nativeName}</div>
                <div className="lang-english">{lang.englishName}</div>
              </div>

              <div className="lang-sample">{lang.sample}</div>
            </button>
          );
        })}
      </section>

      <section className="glass-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">{previewT.language.title}</h3>
            <p className="card-subtitle">{t.language.previewNote}</p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={selected === language}
          >
            <CheckCircleIcon size={16} />
            <span>{t.language.savePreference}</span>
          </button>
        </div>

        <div className="meta-line" style={{ gap: '14px', rowGap: '8px' }}>
          <span>{previewT.nav.home}</span>
          <span className="meta-sep" aria-hidden="true">·</span>
          <span>{previewT.nav.consumption}</span>
          <span className="meta-sep" aria-hidden="true">·</span>
          <span>{previewT.nav.notifications}</span>
          <span className="meta-sep" aria-hidden="true">·</span>
          <span>{previewT.nav.account}</span>
          <span className="meta-sep" aria-hidden="true">·</span>
          <span>{previewT.nav.support}</span>
        </div>

        <div className="sample-banner" style={{ marginTop: '18px', marginBottom: 0 }}>
          <InfoIcon size={16} />
          <span>{previewT.sampleNotice}</span>
        </div>
      </section>
    </div>
  );
}
