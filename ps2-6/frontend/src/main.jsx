import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import '@fontsource/noto-sans-devanagari/400.css';
import '@fontsource/noto-sans-devanagari/600.css';
import App from './App.jsx';

// Design tokens first so every later stylesheet can reference the vars.
import './styles/tokens.css';
import './styles/global.css';
import './styles/pages.css';
import './styles/embedded.css';
import './styles/responsive.css';
import './components/ui/ui.css';
import './styles/restyle.css';

createRoot(document.getElementById('root')).render(<App />);
