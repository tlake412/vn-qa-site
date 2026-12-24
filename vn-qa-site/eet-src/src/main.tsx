import '@fontsource/source-serif-4/latin-700.css';
import '@fontsource/source-serif-4/latin-ext-700.css';
import '@fontsource/source-serif-4/vietnamese-700.css';
import { render } from 'preact';
import { App } from './App';
import './styles.css';

const root = document.getElementById('app');
if (root) render(<App />, root);
