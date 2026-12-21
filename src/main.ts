import { mount } from 'svelte';
import '@fontsource/marcellus/latin-400.css';
import '@fontsource/gfs-neohellenic/latin-400.css';
import '@fontsource/gfs-neohellenic/latin-700.css';
import './ui/style.css';
import App from './ui/App.svelte';
mount(App, { target: document.getElementById('app')! });
