/* ===== Simulado gerado pelo agente a partir do material de estudo ===== */
const Simulado = {
  arquivos: [],
  atual: null,      // { titulo, questoes, respostas: [], indice, nivel, etapaId }
  LETRAS: ['A', 'B', 'C', 'D', 'E'],
  LIMITE_MB: 24,

  SCHEMA: {
    type: 'object',
    additionalProperties: false,
    required: ['titulo', 'questoes'],
    properties: {
      titulo: { type: 'string' },
      questoes: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['enunciado', 'alternativas', 'correta', 'explicacao'],
          properties: {
            enunciado: { type: 'string' },
            alternativas: { type: 'array', items: { type: 'string' } },
            correta: { type: 'integer' },
            explicacao: { type: 'string' },
          },
        },
      },
    },
  },

  /* ---------- Arquivos ---------- */
  aceito(f) {
    return f.type === 'application/pdf' || /\.pdf$/i.test(f.name) || /\.docx$/i.test(f.name) || /^image\/(png|jpeg|webp|gif)$/.test(f.type);
  },
  adicionar(lista) {
    const recusados = [];
    for (const f of lista) {
      if (!this.aceito(f)) { recusados.push(f.name); continue; }
      if (!this.arquivos.some(a => a.name === f.name && a.size === f.size)) this.arquivos.push(f);
    }
    if (recusados.length) toast('⚠️ Formato não suportado: ' + escapar(recusados.join(', ')), 4000);
    this.renderArquivos();
  },
  renderArquivos() {
    const ic = f => /pdf/i.test(f.name) ? '📕' : /docx/i.test(f.name) ? '📘' : '🖼️';
    const mb = this.arquivos.reduce((s, f) => s + f.size, 0) / 1048576;
    $('#lista-arquivos').innerHTML = this.arquivos.map((f, i) =>
      `<li>${ic(f)} ${escapar(f.name)} <small>(${(f.size / 1048576).toFixed(1)} MB)</small><button class="btn-icone" data-rem="${i}" title="Remover">✕</button></li>`).join('') +
      (mb > this.LIMITE_MB ? `<li style="background:#fde3e3;color:#8c2626">Total ${mb.toFixed(1)} MB — o limite é ${this.LIMITE_MB} MB</li>` : '');
  },

  async montarConteudo() {
    const blocos = [];
    let total = 0;
    for (const f of this.arquivos) {
      total += f.size;
      if (total > this.LIMITE_MB * 1048576) throw new Error(`O material passa de ${this.LIMITE_MB} MB. Remova alguns arquivos.`);
      if (/\.docx$/i.test(f.name)) {
        await carregarScript('https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js');
        const { value } = await mammoth.extractRawText({ arrayBuffer: await lerArquivo(f) });
        if (!value.trim()) throw new Error(`Não encontrei texto em "${f.name}".`);
        blocos.push({ type: 'document', title: f.name, source: { type: 'text', media_type: 'text/plain', data: value } });
      } else {
        const dataURL = await lerArquivo(f, 'dataURL');
        const base64 = dataURL.slice(dataURL.indexOf(',') + 1);
        if (/pdf/i.test(f.type) || /\.pdf$/i.test(f.name)) blocos.push({ type: 'document', title: f.name, source: { type: 'base64', media_type: 'application/pdf', data: base64 } });
        else blocos.push({ type: 'image', source: { type: 'base64', media_type: f.type, data: base64 } });
      }
    }
    return blocos;
  },

  /* ---------- Geração ---------- */
  paraEtapa(id) {
    App.trocarAba('simulado');
    this.voltarConfig();
    $('#sim-etapa').value = id;
    toast('🎯 Etapa selecionada. Anexe o material (opcional) e clique em Gerar simulado.');
  },

  async gerar() {
    const erro = $('#sim-erro'); erro.textContent = '';
    if (!IA.configurada()) { erro.textContent = 'Configure sua chave da API em ⚙️ Configurações para gerar simulados.'; return; }
    const etapaId = $('#sim-etapa').value;
    const etapa = etapaId ? Plano.buscar(etapaId) : null;
    if (!this.arquivos.length && !etapa) { erro.textContent = 'Anexe pelo menos um arquivo de material ou escolha uma etapa do plano.'; return; }

    const qtd = +$('#sim-qtd').value, nivel = $('#sim-nivel').value, dific = $('#sim-dific').value, foco = $('#sim-foco').value.trim();
    const btn = $('#btn-gerar-simulado');
    const rotulo = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="carregando"></span> Gerando simulado… (pode levar 1 a 2 minutos)';
    try {
      const conteudo = await this.montarConteudo();
      conteudo.push({
        type: 'text',
        text: `Crie um simulado com exatamente ${qtd} questões de múltipla escolha, no padrão de provas escolares brasileiras.
Nível: ${nivel}. Dificuldade: ${dific}.
${etapa ? `Etapa do plano de estudos: ${etapa.materia} – ${etapa.titulo}.${etapa.descricao ? ' Conteúdo previsto: ' + etapa.descricao.replace(/\n/g, '; ') : ''}${etapa.notas ? ' Anotações do aluno: ' + etapa.notas : ''}` : ''}
${foco ? 'Foco pedido pelo aluno: ' + foco : ''}
${this.arquivos.length ? 'Baseie TODAS as questões no material anexado acima; não cobre o que não estiver nele.' : 'Não há material anexado: baseie as questões no conteúdo usual desta matéria e etapa, para o nível indicado.'}

Regras:
- Cada questão tem exatamente 5 alternativas (A a E), sem as letras no texto da alternativa, e apenas uma correta.
- "correta" é o índice da alternativa certa, de 0 (A) a 4 (E). Distribua as respostas certas entre as letras.
- Alternativas erradas plausíveis, com erros comuns de estudantes; evite "todas/nenhuma das anteriores".
- Enunciados claros e completos, podendo trazer pequenos textos, códigos ou situações-problema.
- "explicacao": 1 a 3 frases explicando por que a correta está certa e, se útil, o erro das outras.
- "titulo": nome curto do simulado (matéria/assunto).
- Tudo em português do Brasil.`,
      });

      const r = await IA.json({
        system: 'Você é um professor experiente que elabora avaliações de múltipla escolha de alta qualidade, fiéis ao material de estudo fornecido.',
        conteudo,
        schema: this.SCHEMA,
      });
      const questoes = (r.questoes || []).filter(q => q.enunciado && Array.isArray(q.alternativas) && q.alternativas.length >= 2 && q.correta >= 0 && q.correta < q.alternativas.length)
        .map(q => ({ ...q, alternativas: q.alternativas.slice(0, 5) }))
        .filter(q => q.correta < q.alternativas.length);
      if (!questoes.length) throw new Error('O agente não retornou questões válidas. Tente novamente.');
      this.atual = { titulo: r.titulo || 'Simulado', questoes, respostas: [], indice: 0, nivel, etapaId, materia: etapa?.materia || '' };
      this.mostrarExecucao();
    } catch (err) {
      console.error(err);
      erro.textContent = '⚠️ ' + IA.mensagemErro(err);
    } finally {
      btn.disabled = false; btn.innerHTML = rotulo;
    }
  },

  /* ---------- Execução ---------- */
  mostrarExecucao() {
    $('#simulado-config').classList.add('oculto');
    $('#simulado-resultado').classList.add('oculto');
    $('#simulado-execucao').classList.remove('oculto');
    $('#sim-titulo').textContent = this.atual.titulo;
    this.renderQuestao();
  },

  renderQuestao() {
    const s = this.atual, q = s.questoes[s.indice], resp = s.respostas[s.indice];
    $('#sim-contador').textContent = `Questão ${s.indice + 1} de ${s.questoes.length} · ✅ ${s.respostas.filter((r, i) => r === s.questoes[i].correta).length} acertos`;
    $('#sim-barra').style.width = ((s.indice + (resp !== undefined ? 1 : 0)) / s.questoes.length * 100) + '%';
    const respondida = resp !== undefined;
    $('#questao').innerHTML = `
      <div class="enunciado">${s.indice + 1}. ${escapar(q.enunciado)}</div>
      ${q.alternativas.map((a, i) => {
        let cls = '';
        if (respondida && i === q.correta) cls = 'certa';
        else if (respondida && i === resp) cls = 'errada';
        return `<button class="alternativa ${cls}" data-i="${i}" ${respondida ? 'disabled' : ''}><span class="letra">${this.LETRAS[i]}</span><span>${escapar(a)}</span></button>`;
      }).join('')}
      ${respondida ? `<div class="feedback ${resp === q.correta ? 'ok' : 'nok'}">
        <strong>${resp === q.correta ? '✅ Correto!' : `❌ Incorreto. A resposta certa é a letra ${this.LETRAS[q.correta]}.`}</strong>${escapar(q.explicacao)}</div>` : ''}`;
    const prox = $('#btn-sim-proxima');
    prox.disabled = !respondida;
    prox.textContent = s.indice === s.questoes.length - 1 ? '🏁 Ver resultado' : 'Próxima ➜';
  },

  responder(i) {
    const s = this.atual;
    if (s.respostas[s.indice] !== undefined) return;
    s.respostas[s.indice] = i;
    this.renderQuestao();
    $('.feedback')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  },

  proxima() {
    const s = this.atual;
    if (s.indice < s.questoes.length - 1) { s.indice++; this.renderQuestao(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    else this.finalizar();
  },

  finalizar() {
    const s = this.atual;
    const acertos = s.respostas.filter((r, i) => r === s.questoes[i].correta).length;
    const total = s.questoes.length;
    const pct = Math.round(acertos / total * 100);
    const nota = (acertos / total * 10).toFixed(1).replace('.', ',');
    const msg = pct >= 90 ? '🏆 Excelente! Domínio total do conteúdo.' : pct >= 70 ? '🎉 Muito bem! Você está no caminho certo.' : pct >= 50 ? '💪 Bom esforço! Revise os pontos que errou.' : '📚 Vale revisar o material e tentar de novo.';

    Sessao.dados.simulados.unshift({ id: novoId('s'), data: Date.now(), titulo: s.titulo, materia: s.materia, nivel: s.nivel, acertos, total, etapaId: s.etapaId });
    Sessao.dados.simulados = Sessao.dados.simulados.slice(0, 100);
    Sessao.salvar();

    $('#simulado-execucao').classList.add('oculto');
    const res = $('#simulado-resultado');
    res.classList.remove('oculto');
    res.innerHTML = `
      <div class="placar">
        <div>📊 Resultado do simulado</div>
        <div class="nota">${acertos}/${total}</div>
        <div><b>${pct}% de acertos</b> · Nota <b>${nota}</b></div>
        <div class="mensagem">${msg}</div>
      </div>
      <div class="barra-acoes" style="justify-content:center">
        <button class="btn btn-primario" data-r="refazer">🔁 Refazer</button>
        <button class="btn btn-secundario" data-r="caderno">📓 Salvar revisão no caderno</button>
        <button class="btn btn-secundario" data-r="tutor">💬 Tirar dúvidas dos erros</button>
        <button class="btn btn-fantasma" data-r="novo">Novo simulado</button>
      </div>
      <h3>Revisão</h3>
      ${s.questoes.map((q, i) => {
        const ok = s.respostas[i] === q.correta;
        return `<div class="revisao-item ${ok ? 'ok' : 'nok'}">
          <p><b>${i + 1}. ${escapar(q.enunciado)}</b></p>
          <p>${ok ? '✅' : '❌'} Sua resposta: ${this.LETRAS[s.respostas[i]]}) ${escapar(q.alternativas[s.respostas[i]])}</p>
          ${ok ? '' : `<p>✔ Correta: ${this.LETRAS[q.correta]}) ${escapar(q.alternativas[q.correta])}</p>`}
          <p><small>${escapar(q.explicacao)}</small></p></div>`;
      }).join('')}`;
    this.renderHistorico();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast(`🏁 Simulado concluído: ${acertos} de ${total} (${pct}%)`, 4000);
  },

  salvarNoCaderno() {
    const s = this.atual;
    const acertos = s.respostas.filter((r, i) => r === s.questoes[i].correta).length;
    const html = `<h2>${escapar(s.titulo)} – ${acertos}/${s.questoes.length}</h2>` + s.questoes.map((q, i) =>
      `<p><b>${i + 1}. ${escapar(q.enunciado)}</b></p><p>${s.respostas[i] === q.correta ? '✅' : '❌'} Resposta certa: ${this.LETRAS[q.correta]}) ${escapar(q.alternativas[q.correta])}</p><p><i>${escapar(q.explicacao)}</i></p><p><br></p>`).join('');
    const p = { id: novoId('p'), titulo: 'Revisão: ' + s.titulo, conteudo: html, etapaId: s.etapaId || '', criado: Date.now(), atualizado: Date.now() };
    Sessao.dados.caderno.push(p); Sessao.salvar();
    toast('📓 Revisão salva no caderno.');
  },

  perguntarTutor() {
    const s = this.atual;
    const erros = s.questoes.map((q, i) => ({ q, r: s.respostas[i] })).filter(x => x.r !== x.q.correta);
    if (!erros.length) { toast('Você não errou nenhuma questão! 🎉'); return; }
    const txt = `Errei estas questões do simulado "${s.titulo}". Me explique os conceitos envolvidos:\n` +
      erros.slice(0, 5).map(x => `- ${x.q.enunciado} (marquei "${x.q.alternativas[x.r]}", a certa era "${x.q.alternativas[x.q.correta]}")`).join('\n');
    Chat.abrir(txt);
  },

  voltarConfig() {
    $('#simulado-execucao').classList.add('oculto');
    $('#simulado-resultado').classList.add('oculto');
    $('#simulado-config').classList.remove('oculto');
  },

  render() {
    const sel = $('#sim-etapa'), val = sel.value;
    Caderno.opcoesEtapas(sel, val);
    sel.options[0].textContent = '— Nenhuma —';
    this.renderHistorico();
  },

  renderHistorico() {
    const h = Sessao.dados.simulados;
    $('#historico-simulados').innerHTML = h.length ? `<table><thead><tr><th>Data</th><th>Simulado</th><th>Nível</th><th>Acertos</th><th>Nota</th></tr></thead><tbody>
      ${h.map(x => `<tr><td>${fmtDataHora(x.data)}</td><td>${escapar(x.titulo)}${x.materia ? `<br><small>${escapar(x.materia)}</small>` : ''}</td><td>${escapar(x.nivel || '')}</td><td>${x.acertos}/${x.total} (${Math.round(x.acertos / x.total * 100)}%)</td><td><b>${(x.acertos / x.total * 10).toFixed(1).replace('.', ',')}</b></td></tr>`).join('')}
      </tbody></table>` : '<p class="sub">Nenhum simulado realizado ainda.</p>';
  },

  iniciar() {
    const zona = $('#zona-arquivo');
    $('#input-material').onchange = e => { this.adicionar([...e.target.files]); e.target.value = ''; };
    ['dragenter', 'dragover'].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.add('arrastando'); }));
    ['dragleave', 'drop'].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.remove('arrastando'); }));
    zona.addEventListener('drop', e => this.adicionar([...e.dataTransfer.files]));
    $('#lista-arquivos').onclick = e => { const b = e.target.closest('[data-rem]'); if (b) { this.arquivos.splice(+b.dataset.rem, 1); this.renderArquivos(); } };
    $('#btn-gerar-simulado').onclick = () => this.gerar();
    $('#questao').onclick = e => { const b = e.target.closest('.alternativa'); if (b && !b.disabled) this.responder(+b.dataset.i); };
    $('#btn-sim-proxima').onclick = () => this.proxima();
    $('#btn-sim-abandonar').onclick = async () => { if (await confirmar('Abandonar simulado', '<p>Sair do simulado? O progresso desta tentativa será perdido.</p>', 'Abandonar', true)) this.voltarConfig(); };
    $('#simulado-resultado').onclick = e => {
      const r = e.target.closest('[data-r]')?.dataset.r;
      if (r === 'refazer') { this.atual.respostas = []; this.atual.indice = 0; this.mostrarExecucao(); }
      else if (r === 'novo') this.voltarConfig();
      else if (r === 'caderno') this.salvarNoCaderno();
      else if (r === 'tutor') this.perguntarTutor();
    };
  },
};
