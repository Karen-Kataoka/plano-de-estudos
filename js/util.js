/* ===== Utilidades compartilhadas ===== */
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

const STATUS = {
  pendente: { rotulo: 'Pendente', icone: '⏳' },
  andamento: { rotulo: 'Em andamento', icone: '🔄' },
  concluido: { rotulo: 'Concluído', icone: '✅' },
  cancelado: { rotulo: 'Cancelado', icone: '⛔' },
};

const CORES_MATERIA = {
  'Curso Agente de IA': '#7b4fd6',
  'HTML, CSS e JS': '#e46a1f',
  'Python': '#2f6fd1',
  'Banco de Dados': '#1f9d63',
  'Arquitetura de Computadores': '#c2417a',
  'Sistemas de Informação': '#0f8fa0',
  'LabVida': '#b08a00',
  'Curso livre': '#6c7a99',
  'Código (JS/Python)': '#3b4a8f',
  'Revisão geral': '#8a5a00',
  'Feriado': '#d04545',
  'Pausa': '#c9cfe3',
};
const PALETA_EXTRA = ['#5c6bc0', '#00897b', '#f4511e', '#8e24aa', '#43a047', '#3949ab', '#d81b60', '#6d4c41'];
function corMateria(nome) {
  if (CORES_MATERIA[nome]) return CORES_MATERIA[nome];
  let h = 0; for (const c of String(nome)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA_EXTRA[h % PALETA_EXTRA.length];
}

function escapar(txt) {
  return String(txt ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function novoId(prefixo = 'x') { return prefixo + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/* Datas (sempre como 'AAAA-MM-DD', no fuso local) */
function hojeISO() { const d = new Date(); return isoLocal(d); }
function isoLocal(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function parseISO(s) { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); }
function fmtData(s) { if (!s) return '—'; const [a, m, d] = s.split('-'); return `${d}/${m}/${a}`; }
function somaDias(s, n) { const d = parseISO(s); d.setDate(d.getDate() + n); return isoLocal(d); }
function difDias(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 86400000); }
function fmtDataHora(ts) { return new Date(ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); }

/* Persistência no navegador */
const Armazem = {
  ler(chave, padrao = null) {
    try { const v = localStorage.getItem(chave); return v ? JSON.parse(v) : padrao; } catch { return padrao; }
  },
  gravar(chave, valor) { localStorage.setItem(chave, JSON.stringify(valor)); },
  remover(chave) { localStorage.removeItem(chave); },
};

/* Hash de senha (SHA-256 com salt; PBKDF2 quando disponível) */
async function hashSenha(senha, salt) {
  const enc = new TextEncoder();
  if (window.crypto?.subtle) {
    const chave = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 120000, hash: 'SHA-256' }, chave, 256);
    return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  // alternativa simples se a página não estiver em contexto seguro
  let h = 2166136261; const s = salt + ':' + senha;
  for (let i = 0; i < 50000; i++) h = Math.imul(h ^ s.charCodeAt(i % s.length), 16777619) >>> 0;
  return 'f' + h.toString(16);
}

/* Toast */
let _toastTimer;
function toast(msg, ms = 2800) {
  const t = $('#toast');
  t.innerHTML = msg;
  t.classList.add('visivel');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => t.classList.remove('visivel'), ms);
}

/* Diálogo genérico: retorna a promessa com o valor do botão clicado */
function dialogo({ titulo, html, botoes = [{ rotulo: 'OK', valor: true, classe: 'btn-primario' }] }) {
  return new Promise(resolve => {
    const fundo = $('#dialogo');
    $('#dialogo-titulo').textContent = titulo;
    $('#dialogo-corpo').innerHTML = html || '';
    const acoes = $('#dialogo-acoes');
    acoes.innerHTML = '';
    const fechar = v => { fundo.classList.add('oculto'); resolve(v); };
    botoes.forEach(b => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'btn ' + (b.classe || 'btn-fantasma');
      el.textContent = b.rotulo;
      el.onclick = () => fechar(typeof b.valor === 'function' ? b.valor() : b.valor);
      acoes.appendChild(el);
    });
    fundo.onclick = e => { if (e.target === fundo) fechar(null); };
    fundo.classList.remove('oculto');
    const campo = $('#dialogo-corpo input, #dialogo-corpo textarea');
    if (campo) campo.focus(); else acoes.lastChild?.focus();
  });
}
const confirmar = (titulo, html, rotuloOk = 'Confirmar', perigo = false) =>
  dialogo({ titulo, html, botoes: [{ rotulo: 'Cancelar', valor: false }, { rotulo: rotuloOk, valor: true, classe: perigo ? 'btn-perigo' : 'btn-primario' }] });
async function pedirTexto(titulo, valorAtual = '', rotulo = '') {
  const r = await dialogo({
    titulo,
    html: `<label>${escapar(rotulo)}<input type="text" id="dlg-texto" value="${escapar(valorAtual)}"></label>`,
    botoes: [{ rotulo: 'Cancelar', valor: null }, { rotulo: 'Salvar', valor: () => $('#dlg-texto').value.trim(), classe: 'btn-primario' }],
  });
  return r;
}

/* Markdown simples e seguro para as respostas do tutor */
function markdown(txt) {
  const blocos = [];
  let s = escapar(txt).replace(/```(\w*)\n?([\s\S]*?)```/g, (_, l, c) => { blocos.push(`<pre><code>${c}</code></pre>`); return `\u0000${blocos.length - 1}\u0000`; });
  s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/^#{1,6}\s*(.+)$/gm, '<strong>$1</strong>');
  const linhas = s.split('\n'); let html = '', lista = null;
  const fechaLista = () => { if (lista) { html += `</${lista}>`; lista = null; } };
  for (const l of linhas) {
    let m;
    if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { if (lista !== 'ul') { fechaLista(); html += '<ul>'; lista = 'ul'; } html += `<li>${m[1]}</li>`; }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (lista !== 'ol') { fechaLista(); html += '<ol>'; lista = 'ol'; } html += `<li>${m[1]}</li>`; }
    else if (l.trim() === '') { fechaLista(); }
    else { fechaLista(); html += `<p>${l}</p>`; }
  }
  fechaLista();
  return html.replace(/\u0000(\d+)\u0000/g, (_, i) => blocos[+i]);
}

/* Carregamento sob demanda de bibliotecas externas */
const _scripts = {};
function carregarScript(url) {
  if (!_scripts[url]) _scripts[url] = new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = url; s.onload = ok; s.onerror = () => { delete _scripts[url]; erro(new Error('Não foi possível carregar ' + url)); };
    document.head.appendChild(s);
  });
  return _scripts[url];
}
function lerArquivo(arquivo, modo = 'arrayBuffer') {
  return new Promise((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(r.result); r.onerror = () => erro(r.error);
    if (modo === 'dataURL') r.readAsDataURL(arquivo); else if (modo === 'text') r.readAsText(arquivo); else r.readAsArrayBuffer(arquivo);
  });
}
function baixar(nome, conteudo, tipo = 'application/json') {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
