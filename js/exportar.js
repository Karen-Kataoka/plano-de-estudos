/* ===== Exportação do caderno para Word (.docx) e PDF ===== */
const Exportar = {
  nomeArquivo(t) { return (t || 'caderno').replace(/[\\/:*?"<>|]/g, '_').slice(0, 80); },

  /* ---------- HTML do caderno -> parágrafos ---------- */
  BLOCOS: new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE']),

  paragrafos(html) {
    const raiz = document.createElement('div');
    raiz.innerHTML = html;
    const paras = [];
    let atual = null;
    const novo = (tipo = 'p', prefixo = '') => (atual = { tipo, prefixo, runs: [] }, paras.push(atual), atual);
    const fecha = () => { atual = null; };

    const inline = (no, fmt) => {
      if (no.nodeType === 3) {
        const t = no.textContent.replace(/[\r\n]+/g, ' ');
        if (!t) return;
        if (!atual) novo();
        atual.runs.push({ t, ...fmt });
        return;
      }
      if (no.nodeType !== 1) return;
      const tag = no.tagName;
      if (tag === 'BR') { if (!atual) novo(); atual.runs.push({ br: true }); return; }
      if (this.BLOCOS.has(tag)) return bloco(no, fmt);
      const f = { ...fmt };
      const st = no.style || {};
      if (tag === 'B' || tag === 'STRONG' || st.fontWeight === 'bold' || +st.fontWeight >= 600) f.b = true;
      if (tag === 'I' || tag === 'EM' || st.fontStyle === 'italic') f.i = true;
      if (tag === 'U' || /underline/.test(st.textDecoration || '')) f.u = true;
      const fundo = st.backgroundColor || no.getAttribute('bgcolor') || '';
      if (fundo && !/transparent|rgba\(0, 0, 0, 0\)/.test(fundo)) f.hl = true;
      no.childNodes.forEach(c => inline(c, f));
    };

    const bloco = (no, fmt) => {
      const tag = no.tagName;
      if (tag === 'UL' || tag === 'OL') {
        let n = 0;
        for (const li of no.children) {
          if (li.tagName !== 'LI') { bloco(li, fmt); continue; }
          n++; fecha();
          novo('li', tag === 'OL' ? n + '. ' : '• ');
          li.childNodes.forEach(c => inline(c, fmt));
          fecha();
        }
        return;
      }
      fecha();
      novo(/^H[1-6]$/.test(tag) ? 'h' : 'p');
      no.childNodes.forEach(c => inline(c, fmt));
      fecha();
    };

    raiz.childNodes.forEach(c => inline(c, {}));
    // remove a quebra de linha que sobra no fim de "<div>texto<br></div>"
    paras.forEach(p => { if (p.runs.length > 1 && p.runs[p.runs.length - 1].br) p.runs.pop(); });
    return paras;
  },

  /* ---------- Word (.docx) ---------- */
  xml(t) {
    return String(t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },

  run(r, extra = {}) {
    if (r.br) return '<w:r><w:br/></w:r>';
    const f = { ...r, ...extra };
    const props = (f.b ? '<w:b/>' : '') + (f.i ? '<w:i/>' : '') + (f.cor ? `<w:color w:val="${f.cor}"/>` : '') +
      (f.sz ? `<w:sz w:val="${f.sz}"/><w:szCs w:val="${f.sz}"/>` : '') + (f.hl ? '<w:highlight w:val="yellow"/>' : '') + (f.u ? '<w:u w:val="single"/>' : '');
    return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${this.xml(f.t)}</w:t></w:r>`;
  },

  paragrafoXML(p) {
    if (p.tipo === 'h') return `<w:p><w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr>${p.runs.map(r => this.run(r, { b: true, sz: 30, cor: '1E2F78' })).join('')}</w:p>`;
    if (p.tipo === 'li') return `<w:p><w:pPr><w:spacing w:after="60"/><w:ind w:left="720" w:hanging="360"/></w:pPr>${this.run({ t: p.prefixo })}${p.runs.map(r => this.run(r)).join('')}</w:p>`;
    return `<w:p>${p.runs.map(r => this.run(r)).join('')}</w:p>`;
  },

  documentoXML(paginas) {
    const corpo = paginas.map((pg, i) => {
      const et = pg.etapaId ? Plano.buscar(pg.etapaId) : null;
      const sub = [et ? `${et.materia} – ${et.titulo}` : '', 'Atualizado em ' + fmtDataHora(pg.atualizado)].filter(Boolean).join(' · ');
      return (i ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '') +
        `<w:p><w:pPr><w:spacing w:after="60"/></w:pPr>${this.run({ t: pg.titulo || 'Sem título', b: true, sz: 40, cor: '1E2F78' })}</w:p>` +
        `<w:p><w:pPr><w:spacing w:after="240"/></w:pPr>${this.run({ t: sub, i: true, sz: 18, cor: '7A8299' })}</w:p>` +
        (this.paragrafos(pg.conteudo).map(p => this.paragrafoXML(p)).join('') || '<w:p/>');
    }).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + corpo +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>' +
      '</w:body></w:document>';
  },

  async word(paginas, nome) {
    await carregarScript('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js');
    const zip = new JSZip();
    zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '</Types>');
    zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>');
    zip.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>');
    zip.file('word/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults>' +
      '<w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="23"/><w:szCs w:val="23"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault>' +
      '</w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>');
    zip.file('word/document.xml', this.documentoXML(paginas));
    const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: this.nomeArquivo(nome) + '.docx' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  },

  /* ---------- PDF (impressão do navegador -> "Salvar como PDF") ---------- */
  pdf(paginas, nome) {
    const corpo = paginas.map(pg => {
      const et = pg.etapaId ? Plano.buscar(pg.etapaId) : null;
      const sub = [et ? `${et.materia} – ${et.titulo}` : '', 'Atualizado em ' + fmtDataHora(pg.atualizado)].filter(Boolean).join(' · ');
      return `<section><h1>${escapar(pg.titulo || 'Sem título')}</h1><p class="sub">${escapar(sub)}</p><div class="conteudo">${pg.conteudo}</div></section>`;
    }).join('');
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${escapar(this.nomeArquivo(nome))}</title><style>
      @page { size: A4; margin: 2cm; }
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      body { font-family: Calibri, "Segoe UI", Arial, sans-serif; font-size: 11.5pt; line-height: 1.5; color: #1d2333; margin: 0; }
      section + section { break-before: page; }
      h1 { font-size: 20pt; color: #1e2f78; margin: 0 0 2pt; }
      .sub { color: #7a8299; font-style: italic; font-size: 9pt; margin: 0 0 14pt; border-bottom: 1px solid #dfe3ee; padding-bottom: 6pt; }
      h2 { font-size: 15pt; color: #1e2f78; margin: 12pt 0 6pt; }
      .conteudo p, .conteudo div { margin: 0 0 4pt; }
      ul, ol { margin: 4pt 0 6pt; }
    </style></head><body>${corpo}</body></html>`;

    const iframe = Object.assign(document.createElement('iframe'), { style: 'position:fixed;right:0;bottom:0;width:0;height:0;border:0' });
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument;
    doc.open(); doc.write(html); doc.close();
    const tituloOriginal = document.title;
    document.title = this.nomeArquivo(nome);   // nome sugerido para o PDF
    const limpar = () => { document.title = tituloOriginal; setTimeout(() => iframe.remove(), 500); };
    setTimeout(() => {
      iframe.contentWindow.addEventListener('afterprint', limpar, { once: true });
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      setTimeout(limpar, 60000);
    }, 300);
    toast('🧾 Na janela de impressão, escolha <b>"Salvar como PDF"</b> como destino.', 5000);
  },
};
