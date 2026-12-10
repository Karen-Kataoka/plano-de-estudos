/* ===== Integração com o Claude (API da Anthropic), direto do navegador =====
   O usuário informa a própria chave em Configurações; ela fica salva só neste navegador. */
const IA = {
  _sdk: null,

  async sdk() {
    if (!this._sdk) {
      try { this._sdk = (await import('https://esm.sh/@anthropic-ai/sdk')).default; }
      catch (e) { throw new Error('Não foi possível carregar o SDK da Anthropic. Verifique sua conexão com a internet.'); }
    }
    return this._sdk;
  },

  configurada() { return !!Sessao.dados?.config?.chave; },

  async cliente() {
    const { chave } = Sessao.dados.config;
    if (!chave) throw new Error('SEM_CHAVE');
    const Anthropic = await this.sdk();
    return new Anthropic({ apiKey: chave, dangerouslyAllowBrowser: true });
  },

  modelo() { return Sessao.dados.config.modelo || 'claude-opus-5-5'; },

  // Parâmetros comuns: nos modelos Opus/Sonnet 5.5, se um filtro de segurança recusar,
  // a API tenta automaticamente um modelo alternativo (fallbacks: "default").
  base(extra) {
    const modelo = this.modelo();
    const p = { model: modelo, ...extra };
    if (modelo === 'claude-opus-5-5' || modelo === 'claude-sonnet-5-5') {
      p.betas = ['server-side-fallback-2026-07-01'];
      p.fallbacks = 'default';
    }
    return p;
  },

  mensagemErro(err) {
    if (err?.message === 'SEM_CHAVE') return 'Configure sua chave da API em ⚙️ Configurações para usar o agente.';
    const st = err?.status;
    if (st === 401) return 'Chave da API inválida. Confira em ⚙️ Configurações.';
    if (st === 403) return 'A chave não tem permissão para este modelo ou recurso.';
    if (st === 429) return 'Limite de uso atingido. Aguarde um pouco e tente de novo.';
    if (st === 413) return 'O material é grande demais. Envie menos arquivos ou arquivos menores.';
    if (st === 529 || st >= 500) return 'O serviço está sobrecarregado no momento. Tente novamente em instantes.';
    if (st === 400) return 'Requisição recusada pela API: ' + (err?.error?.error?.message || err.message);
    if (err?.name === 'APIConnectionError' || /fetch|network/i.test(err?.message)) return 'Sem conexão com a API. Verifique sua internet.';
    return err?.message || 'Erro desconhecido.';
  },

  /* Conversa com streaming: chama aoTexto(parcial) a cada trecho recebido */
  async conversar({ system, mensagens, aoTexto }) {
    const client = await this.cliente();
    const stream = client.beta.messages.stream(this.base({
      max_tokens: 8000,
      output_config: { effort: 'low' },
      system,
      messages: mensagens,
    }));
    let texto = '';
    stream.on('text', t => { texto += t; aoTexto?.(texto); });
    const final = await stream.finalMessage();
    if (final.stop_reason === 'refusal') throw new Error('O agente não pôde responder a esta pergunta.');
    return final.content.filter(b => b.type === 'text').map(b => b.text).join('') || texto;
  },

  /* Resposta estruturada em JSON (validada por esquema) */
  async json({ system, conteudo, schema, maxTokens = 32000 }) {
    const client = await this.cliente();
    const stream = client.beta.messages.stream(this.base({
      max_tokens: maxTokens,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
      system,
      messages: [{ role: 'user', content: conteudo }],
    }));
    const final = await stream.finalMessage();
    if (final.stop_reason === 'refusal') throw new Error('O agente recusou gerar este conteúdo a partir do material enviado.');
    if (final.stop_reason === 'max_tokens') throw new Error('A resposta ficou longa demais. Tente com menos questões.');
    const txt = final.content.filter(b => b.type === 'text').map(b => b.text).join('');
    return JSON.parse(txt);
  },
};
