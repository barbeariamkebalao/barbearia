(function () {
  'use strict';

  // ─── 1. DELAYS ──────────────────────────────────────────────
  const D = { simple: 380, contextual: 650, process: 950, query: 1250 };

  // ─── 2. CATÁLOGO DE SERVIÇOS ────────────────────────────────
  // priceType: 'fixed' | 'variable' (exibe "a partir de")
  const SERVICES_PRINCIPAL = [
    { id: 'fade',      name: 'Degradê / Fade',     cat: 'cabelo',       dur: 40,  price: 45,  badge: 'Mais Pedido',          priceType: 'fixed'    },
    { id: 'tesoura',   name: 'Corte na Tesoura',   cat: 'cabelo',       dur: 45,  price: 50,  badge: null,                   priceType: 'fixed'    },
    { id: 'social',    name: 'Corte Social',        cat: 'cabelo',       dur: 35,  price: 40,  badge: null,                   priceType: 'fixed'    },
    { id: 'pezinho',   name: 'Pezinho',             cat: 'cabelo',       dur: 20,  price: 20,  badge: null,                   priceType: 'fixed'    },
    { id: 'barba',     name: 'Barba Clássica',      cat: 'barba',        dur: 30,  price: 35,  badge: 'Ritual',               priceType: 'fixed'    },
    { id: 'combo',     name: 'Cabelo + Barba',      cat: 'combo',        dur: 80,  price: 70,  badge: '🎁 Sobrancelha Grátis', priceType: 'fixed'    },
    { id: 'luzes',     name: 'Luzes / Reflexos',    cat: 'colorimetria', dur: 90,  price: 80,  badge: null,                   priceType: 'variable' },
    { id: 'platinado', name: 'Platinado / Nevou',   cat: 'colorimetria', dur: 120, price: 120, badge: 'Especialidade',        priceType: 'variable' },
    { id: 'color',     name: 'Colorimetria',        cat: 'colorimetria', dur: 90,  price: 80,  badge: null,                   priceType: 'variable' },
  ];

  const SERVICES_ADDONS = [
    { id: 'sobrancelha',     name: 'Sobrancelha',          dur: 15, price: 15 },
    { id: 'limpeza_pele',    name: 'Limpeza de Pele',      dur: 20, price: 25 },
    { id: 'depilacao_nasal', name: 'Depilação Nasal',      dur: 10, price: 15 },
    { id: 'pigmentacao',     name: 'Pigmentação de Barba', dur: 15, price: 20 },
  ];

  // ─── 3. BARBEIROS ───────────────────────────────────────────
  // qualquer → roteado silenciosamente para Gabriel no WhatsApp
  const BARBERS = {
    qualquer: { id: 'qualquer', name: 'Primeiro Disponível', role: 'Agilidade total',  phone: '5514998918483', photo: null,             interval: 40, slots: ['09:00','09:40','10:20','11:00','11:40','12:20','13:00','13:40','14:20','15:00','15:40','16:20','17:00','17:40','18:20','19:00'] },
    maikon:   { id: 'maikon',   name: 'Maikon',              role: 'Mestre Visagista', phone: '5514998989521', photo: 'assets/images/barbeiro-maikon.png',  interval: 40, slots: ['09:00','09:40','10:20','11:00','11:40','12:20','13:00','13:40','14:20','15:00','15:40','16:20','17:00','17:40','18:20','19:00'] },
    balao:    { id: 'balao',    name: 'Daniel Balão',        role: 'Colorimetria',     phone: '5514996598304', photo: 'assets/images/barbeiro-daniel.png',  interval: 60, slots: ['09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00'] },
    gabriel:  { id: 'gabriel',  name: 'Gabriel',             role: 'Barba Clássica',   phone: '5514998918483', photo: 'assets/images/barbeiro-gabriel.png', interval: 50, slots: ['09:00','09:50','10:40','11:30','12:20','13:10','14:00','14:50','15:40','16:30','17:20','18:10','19:00'] },
  };

  // Preset de barbeiro: definido pela página wrapper antes do carregamento deste script
  const PRESET_BARBER = window.BARBER_PRESET ? BARBERS[window.BARBER_PRESET] : null;

  // Slots simulados ocupados — dá impressão de agenda viva
  const occupiedSlots = [];

  // ─── 4. ESTADO CENTRAL ──────────────────────────────────────
  const state = {
    step:     'welcome',
    customer: { name: '', isKnown: false },
    booking:  { category: null, principal: null, addons: [], barber: null, date: null, time: null },
    prefs:    { sound: false }
  };

  // ─── 5. REFS DOM ────────────────────────────────────────────
  const $chat     = () => document.getElementById('chat-window');
  const $typing   = () => document.getElementById('typing-indicator');
  const $actions  = () => document.getElementById('action-buttons');
  const $progress = () => document.getElementById('progress-bar');

  // ─── 6. CORE DO CHAT ────────────────────────────────────────

  function addMessage(role, html) {
    const win = $chat();
    const div = document.createElement('div');
    div.className = 'chat-bubble ' + role;

    if (role === 'bot') {
      div.innerHTML =
        '<div class="flex items-start gap-2">' +
          '<div class="w-6 h-6 bg-surface border border-chalk/15 rounded-full flex items-center justify-center text-[11px] flex-shrink-0 mt-0.5">✂️</div>' +
          '<div class="flex-1">' + html + '</div>' +
        '</div>';
    } else {
      div.innerHTML = html;
      div.style.alignSelf = 'flex-end';
    }

    win.appendChild(div);
    scrollBottom();
    playSound('message');
  }

  function showTyping() { $typing().classList.remove('hidden'); scrollBottom(); }
  function hideTyping() { $typing().classList.add('hidden'); }
  function clearButtons() { $actions().innerHTML = ''; $actions().className = 'flex flex-col gap-2'; }

  // mode: 'list' (padrão) | 'grid2' (2 colunas)
  function renderButtons(items, mode) {
    const el = $actions();
    el.innerHTML = '';
    el.className = mode === 'grid2' ? 'grid grid-cols-2 gap-2' : 'flex flex-col gap-2';

    items.forEach(item => {
      const btn = document.createElement('button');
      btn.className = 'chat-action-btn' + (item.cls ? ' ' + item.cls : '');
      btn.innerHTML = item.label;
      if (item.action) btn.onclick = item.action;
      el.appendChild(btn);
    });
  }

  // Encadeia mensagens do bot com delays
  function botSeq(messages, done) {
    let i = 0;
    function next() {
      if (i >= messages.length) { if (done) done(); return; }
      const m = messages[i++];
      showTyping();
      setTimeout(() => {
        hideTyping();
        addMessage('bot', m.text);
        setTimeout(next, 80);
      }, m.delay || D.simple);
    }
    next();
  }

  function scrollBottom() {
    requestAnimationFrame(() => { $chat().scrollTop = $chat().scrollHeight; });
  }

  // ─── 7. PROGRESSO ───────────────────────────────────────────
  const PROG = [
    { label: 'Serviço',      steps: ['service-category','service','addons'] },
    { label: 'Profissional', steps: ['barber'] },
    { label: 'Horário',      steps: ['date','time'] },
    { label: 'OK',           steps: ['confirm','success'] },
  ];

  function updateProgress(current) {
    const el = $progress();
    if (!el) return;
    el.innerHTML = '';
    let passedActive = false;

    PROG.forEach((ps, idx) => {
      const isActive = ps.steps.includes(current);
      const isDone   = !isActive && !passedActive;
      if (isActive) passedActive = true;

      const step = document.createElement('div');
      step.className = 'progress-step' + (isActive ? ' active' : isDone ? ' done' : '');
      step.innerHTML = '<div class="ps-dot"></div><span>' + (isDone ? '✓ ' : '') + ps.label + '</span>';
      el.appendChild(step);

      if (idx < PROG.length - 1) {
        const div = document.createElement('div');
        div.className = 'progress-divider';
        el.appendChild(div);
      }
    });
  }

  // ─── 8. HELPERS ─────────────────────────────────────────────

  function greeting() {
    const h = new Date().getHours();
    return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  }

  const firstName = () => state.customer.name.split(' ')[0];

  function totalDuration() {
    const svc  = SERVICES_PRINCIPAL.find(s => s.id === state.booking.principal);
    const base = svc ? svc.dur : 0;
    return base + state.booking.addons.reduce((acc, id) => {
      const a = SERVICES_ADDONS.find(x => x.id === id);
      return acc + (a ? a.dur : 0);
    }, 0);
  }

  function totalPrice() {
    const svc  = SERVICES_PRINCIPAL.find(s => s.id === state.booking.principal);
    const base = svc ? svc.price : 0;
    return base + state.booking.addons.reduce((acc, id) => {
      const a = SERVICES_ADDONS.find(x => x.id === id);
      return acc + (a ? a.price : 0);
    }, 0);
  }

  const fmtPrice = p => 'R$ ' + p.toFixed(2).replace('.', ',');

  function isoToday() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }

  function fmtDateLabel(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt     = new Date(y, m-1, d);
    const days   = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
    const months = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
    return days[dt.getDay()] + ', ' + d + ' de ' + months[m-1];
  }

  function maskPhone(input) {
    let v = input.value.replace(/\D/g,'').slice(0,11);
    if (v.length > 6)      v = '(' + v.slice(0,2) + ') ' + v.slice(2,7) + '-' + v.slice(7);
    else if (v.length > 2) v = '(' + v.slice(0,2) + ') ' + v.slice(2);
    input.value = v;
  }

  function availableSlots(barberId, date) {
    if (barberId === 'qualquer') {
      const all = new Set();
      Object.keys(BARBERS).filter(id => id !== 'qualquer').forEach(id => {
        availableSlots(id, date).forEach(s => all.add(s));
      });
      return [...all].sort();
    }
    const barber = BARBERS[barberId];
    if (!barber || !barber.slots) return [];
    const today  = isoToday();
    const now    = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const dur    = totalDuration();

    return barber.slots.filter(slot => {
      const [h, m] = slot.split(':').map(Number);
      const slotMin = h * 60 + m;
      if (date === today && slotMin <= nowMin + 30) return false;
      if (slotMin + dur > 20 * 60) return false; // não cabe até 20h
      return !occupiedSlots.some(o => o.barber === barberId && o.date === date && o.time === slot);
    });
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 3000);
  }

  function playSound(type) {
    if (!state.prefs.sound) return;
    try {
      const ctx  = new (window.AudioContext || window.webkitAudioContext)();
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = type === 'confirm' ? 1047 : 880;
      gain.gain.value = 0.04;
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      osc.stop(ctx.currentTime + 0.15);
    } catch (e) { /* autoplay bloqueado — ignora */ }
  }

  // ─── 9. STEP: WELCOME ───────────────────────────────────────

  function stepWelcome() {
    state.step = 'welcome';
    clearButtons();
    updateProgress('service-category');

    const saved = getSavedProfile();
    if (saved) {
      state.customer.name    = saved.name;
      state.customer.isKnown = true;
      const first = saved.name.split(' ')[0];
      botSeq([
        { text: greeting() + ', <strong>' + first + '!</strong> 👋', delay: D.simple },
        { text: 'Reconheci você por aqui. Quer agendar como <strong>' + first + '</strong>?', delay: D.contextual },
      ], () => {
        renderButtons([
          { label: '✓ Sim, sou eu', action: () => confirmKnownUser(saved), cls: 'primary' },
          { label: '↩ Não sou eu', action: switchUser },
        ], 'grid2');
      });
    } else {
      botSeq([
        { text: greeting() + '! 👋 Aqui é o assistente da <strong>MK e BALÃO</strong>.', delay: D.simple },
        { text: 'Vou te ajudar a encontrar o horário certo. Mas primeiro…', delay: D.contextual },
        { text: 'Como posso te chamar?', delay: D.simple },
      ], showNameInput);
    }
  }

  function confirmKnownUser(profile) {
    addMessage('user', 'Sim, sou ' + profile.name.split(' ')[0]);
    state.customer.name    = profile.name;
    state.customer.isKnown = true;
    clearButtons();
    botSeq([{ text: 'Boa, ' + profile.name.split(' ')[0] + '! Vamos lá. ✂️', delay: D.simple }], stepServiceCategory);
  }

  function switchUser() {
    addMessage('user', 'Não sou eu');
    state.customer = { name: '', isKnown: false };
    clearButtons();
    botSeq([{ text: 'Tudo bem! Como posso te chamar?', delay: D.contextual }], showNameInput);
  }

  // ─── 10. IDENTIFICAÇÃO: NOME E TELEFONE ─────────────────────

  function showNameInput() {
    const el = $actions();
    el.className = 'flex gap-2';
    el.innerHTML =
      '<input type="text" id="input-name" class="mk-input flex-grow text-sm" placeholder="Seu nome..." autocomplete="name">' +
      '<button class="chat-action-btn primary flex-shrink-0" style="width:auto;padding:0 1rem" onclick="window._submitName()">→</button>';
    const inp = document.getElementById('input-name');
    inp.addEventListener('keypress', e => { if (e.key === 'Enter') window._submitName(); });
    inp.focus();
  }

  function _submitName() {
    const val = (document.getElementById('input-name')?.value || '').trim();
    if (val.length < 2) { showToast('Digite pelo menos 2 letras.'); return; }
    addMessage('user', val);
    state.customer.name = val;
    clearButtons();
    botSeq([
      { text: 'Prazer, <strong>' + val.split(' ')[0] + '!</strong> 🤝', delay: D.contextual },
      { text: 'Qual o seu WhatsApp? (com DDD)', delay: D.simple },
    ], showPhoneInput);
  }

  function showPhoneInput() {
    const el = $actions();
    el.className = 'flex gap-2';
    el.innerHTML =
      '<input type="tel" id="input-phone" class="mk-input flex-grow text-sm" placeholder="(14) 99999-9999">' +
      '<button class="chat-action-btn primary flex-shrink-0" style="width:auto;padding:0 1rem" onclick="window._submitPhone()">→</button>';
    const inp = document.getElementById('input-phone');
    inp.addEventListener('input', () => maskPhone(inp));
    inp.addEventListener('keypress', e => { if (e.key === 'Enter') window._submitPhone(); });
    inp.focus();
  }

  function _submitPhone() {
    const val = (document.getElementById('input-phone')?.value || '').trim();
    if (val.length < 14) { showToast('Informe o telefone com DDD.'); return; }
    addMessage('user', val);
    try { localStorage.setItem('mk_user_profile', JSON.stringify({ name: state.customer.name, phone: val })); } catch(e) {}
    clearButtons();
    botSeq([{ text: 'Salvo! ✓', delay: D.simple }], stepServiceCategory);
  }

  // ─── 11. STEP: CATEGORIA DE SERVIÇO ─────────────────────────

  function stepServiceCategory() {
    state.step = 'service-category';
    state.booking = { category: null, principal: null, addons: [], barber: null, date: null, time: null };
    clearButtons();
    updateProgress('service-category');

    botSeq([
      { text: 'O que vamos fazer hoje, <strong>' + firstName() + '</strong>?', delay: D.contextual },
    ], () => {
      renderButtons([
        { label: '✂️ Cabelo',          action: () => selectCategory('cabelo') },
        { label: '🧔 Barba',           action: () => selectCategory('barba') },
        { label: '💈 Cabelo + Barba',  action: selectCombo },
        { label: '🎨 Colorimetria',    action: () => selectCategory('colorimetria') },
        { label: '✨ Só um adicional', action: () => stepAddons(true) },
      ]);
    });
  }

  function selectCategory(cat) {
    const labels = { cabelo: 'Cabelo ✂️', barba: 'Barba 🧔', colorimetria: 'Colorimetria 🎨' };
    addMessage('user', labels[cat] || cat);
    state.booking.category = cat;
    clearButtons();
    stepService(cat);
  }

  function selectCombo() {
    addMessage('user', 'Cabelo + Barba 💈');
    state.booking.category  = 'combo';
    state.booking.principal = 'combo';
    clearButtons();
    const svc = SERVICES_PRINCIPAL.find(s => s.id === 'combo');
    botSeq([
      { text: 'Aí sim. Combo completo — <strong>' + fmtPrice(svc.price) + '</strong>, ~' + svc.dur + ' min. 🔥', delay: D.contextual },
      { text: '🎁 E a <strong>Sobrancelha é por nossa conta!</strong>', delay: D.simple },
    ], () => stepAddons(false));
  }

  // ─── 12. STEP: SERVIÇO ──────────────────────────────────────

  function stepService(cat) {
    state.step = 'service';
    const services = SERVICES_PRINCIPAL.filter(s => s.cat === cat);

    // Cabelo: inclui o combo como opção direta na lista
    const combo = cat === 'cabelo' ? [SERVICES_PRINCIPAL.find(s => s.id === 'combo')] : [];

    botSeq([{ text: 'Qual serviço?', delay: D.contextual }], () => {
      const allOptions = [...services, ...combo].filter(Boolean).map(svc => {
        const priceLabel = (svc.priceType === 'variable' ? 'a partir de ' : '') + fmtPrice(svc.price);
        const badgeHtml  = svc.badge ? '<span class="text-heritage-gold text-[10px] mr-1.5">' + svc.badge + '</span>' : '';
        return {
          label:  badgeHtml + '<span class="flex-1">' + svc.name + '</span>' +
                  '<span class="ml-auto font-sans-body text-chalk/45 text-[11px] font-normal normal-case tracking-normal">' + priceLabel + '</span>',
          action: () => selectService(svc)
        };
      });

      // Botão voltar para categoria
      allOptions.push({
        label:  '← Voltar',
        cls:    '',
        action: () => { addMessage('user', '← Voltar'); clearButtons(); stepServiceCategory(); }
      });

      renderButtons(allOptions);
    });
  }

  function selectService(svc) {
    addMessage('user', svc.name);
    state.booking.principal = svc.id;
    clearButtons();

    let msg = 'Fechou. <strong>' + svc.name + '</strong> — ' +
      (svc.priceType === 'variable' ? 'a partir de ' : '') + fmtPrice(svc.price) + ', ~' + svc.dur + ' min.';
    if (svc.priceType === 'variable') {
      msg += ' O valor exato é confirmado pelo barbeiro conforme o comprimento.';
    }
    botSeq([{ text: msg, delay: D.contextual }], () => stepAddons(false));
  }

  // ─── 13. STEP: ADICIONAIS ───────────────────────────────────

  function stepAddons(soloMode) {
    state.step = 'addons';
    // Sobrancelha já inclusa no combo — não oferecer como addon pago
    const isCombo = state.booking.principal === 'combo';
    const avail   = isCombo
      ? SERVICES_ADDONS.filter(a => a.id !== 'sobrancelha')
      : SERVICES_ADDONS;

    botSeq([{
      text:  soloMode ? 'Qual adicional você quer?' : 'Quer adicionar algum cuidado? ✨',
      delay: D.contextual
    }], () => renderAddonButtons(avail, soloMode));
  }

  function renderAddonButtons(avail, soloMode) {
    const btns = avail.map(a => {
      const sel = state.booking.addons.includes(a.id);
      return {
        label:  (sel ? '✓ ' : '+ ') +
                '<span class="flex-1">' + a.name + '</span>' +
                '<span class="ml-auto font-sans-body text-chalk/45 text-[11px] font-normal normal-case tracking-normal">' + fmtPrice(a.price) + '</span>',
        cls:    sel ? 'selected' : '',
        action: () => { toggleAddon(a.id, avail, soloMode); }
      };
    });

    const lbl = state.booking.addons.length
      ? 'Continuar com ' + state.booking.addons.length + ' adicional(is)'
      : 'Continuar sem adicional';
    btns.push({ label: lbl, action: () => proceedFromAddons(soloMode), cls: 'primary' });

    // Voltar: para categoria se combo/solo, para serviços se veio de categoria normal
    const backAction = (soloMode || state.booking.principal === 'combo')
      ? () => { addMessage('user', '← Voltar'); state.booking.addons = []; clearButtons(); stepServiceCategory(); }
      : () => { addMessage('user', '← Voltar'); state.booking.principal = null; state.booking.addons = []; clearButtons(); stepService(state.booking.category); };
    btns.push({ label: '← Voltar', action: backAction });

    renderButtons(btns);
  }

  function toggleAddon(id, avail, soloMode) {
    const idx = state.booking.addons.indexOf(id);
    if (idx >= 0) state.booking.addons.splice(idx, 1);
    else state.booking.addons.push(id);
    clearButtons();
    renderAddonButtons(avail, soloMode);
  }

  function proceedFromAddons(soloMode) {
    if (soloMode && !state.booking.addons.length) { showToast('Selecione pelo menos um adicional.'); return; }

    const addonNames = state.booking.addons.map(id => {
      const a = SERVICES_ADDONS.find(x => x.id === id);
      return a ? a.name : id;
    });
    addMessage('user', addonNames.length ? addonNames.join(', ') : 'Sem adicional');
    clearButtons();

    const svc   = SERVICES_PRINCIPAL.find(s => s.id === state.booking.principal);
    const parts = [];
    if (svc)                                parts.push(svc.name);
    if (addonNames.length)                  parts.push(addonNames.join(' + '));
    if (state.booking.principal === 'combo') parts.push('🎁 Sobrancelha Grátis');

    botSeq([{
      text:  'Perfeito. <strong>' + (parts.join(' + ') || 'Serviço selecionado') + '</strong> — ' +
             fmtPrice(totalPrice()) + ', ~' + totalDuration() + ' min.',
      delay: D.contextual
    }], stepBarber);
  }

  // ─── 14. STEP: BARBEIRO ─────────────────────────────────────

  function stepBarber() {
    if (PRESET_BARBER) {
      state.booking.barber = PRESET_BARBER.id;
      botSeq([{ text: 'Tá na agenda do ' + PRESET_BARBER.name + '. ✂️ Agora escolhe o dia.', delay: D.contextual }], stepDate);
      return;
    }
    state.step = 'barber';
    updateProgress('barber');

    botSeq([{ text: 'Com quem você quer ser atendido?', delay: D.contextual }], renderBarberCards);
  }

  const BARBER_TOOLTIP = {
    qualquer: { short: '1º Disponível', spec: 'Primeiro horário livre' },
    maikon:   { short: 'Maikon (MK)',   spec: 'Mestre • Fade & Colorimetria' },
    balao:    { short: 'Daniel Balão',  spec: 'Colorimetria • Platinado' },
    gabriel:  { short: 'Gabriel',       spec: 'Barba Clássica • Tradicional' },
  };

  function renderBarberCards() {
    const el = $actions();
    el.innerHTML = '';
    el.className = 'flex flex-col gap-3';

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-4 gap-3 pt-1 pb-2';

    ['qualquer','maikon','balao','gabriel'].forEach(id => {
      const b    = BARBERS[id];
      const tip  = BARBER_TOOLTIP[id];
      const isSel = state.booking.barber === id;

      const card = document.createElement('button');
      card.className = 'group relative flex flex-col items-center gap-1.5';

      // Foto ou ícone
      const photoInner = id === 'qualquer'
        ? '<div class="w-full h-full flex items-center justify-center text-xl">⚡</div>'
        : b.photo
          ? '<img src="' + b.photo + '" alt="' + b.name + '" class="w-full h-full object-cover object-top" onerror="this.style.display=\'none\'">'
          : '<div class="w-full h-full flex items-center justify-center font-brush text-lg text-heritage-red">' + b.name[0] + '</div>';

      const ringCls = isSel
        ? 'border-heritage-red shadow-[0_0_0_3px_rgba(211,43,47,0.35)]'
        : 'border-chalk/25 group-hover:border-heritage-red group-hover:shadow-[0_0_0_3px_rgba(211,43,47,0.2)]';

      const nameCls = isSel
        ? 'text-heritage-red font-bold'
        : 'text-chalk/40 group-hover:text-chalk';

      card.innerHTML =
        // Tooltip card (aparece no hover)
        '<div class="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 bg-midnight border border-chalk/20 px-3 py-2 ' +
             'opacity-0 group-hover:opacity-100 transition-all duration-150 pointer-events-none z-20 min-w-max ' +
             'shadow-[0_4px_20px_rgba(0,0,0,0.6)] translate-y-1 group-hover:translate-y-0">' +
          '<div class="font-sans-condensed text-xs uppercase tracking-wider text-chalk font-bold">' + tip.short + '</div>' +
          '<div class="font-sans-body text-[10px] text-chalk/50 mt-0.5">' + tip.spec + '</div>' +
        '</div>' +
        // Avatar circular
        '<div class="w-14 h-14 rounded-full overflow-hidden border-classic bg-surface transition-all duration-200 ' + ringCls + '">' +
          photoInner +
        '</div>' +
        // Nome abaixo
        '<span class="font-sans-condensed text-[9px] uppercase tracking-wide transition-colors leading-tight text-center w-full truncate px-1 ' + nameCls + '">' +
          (id === 'qualquer' ? '1º Disp.' : b.name.split(' ')[0]) +
        '</span>';

      card.onclick = () => selectBarber(id);
      grid.appendChild(card);
    });

    el.appendChild(grid);

    // Botão voltar para adicionais
    const back = document.createElement('button');
    back.className = 'chat-action-btn';
    back.textContent = '← Voltar';
    back.onclick = () => {
      addMessage('user', '← Voltar');
      state.booking.barber = null;
      clearButtons();
      stepAddons(false);
    };
    el.appendChild(back);
  }

  function selectBarber(barberId) {
    const b   = BARBERS[barberId];
    const lbl = barberId === 'qualquer' ? 'Primeiro Disponível ⚡' : b.name;
    addMessage('user', lbl);
    state.booking.barber = barberId;
    clearButtons();

    const txt = barberId === 'qualquer' ? 'Ótimo. Vou verificar o primeiro horário livre.' : b.name + ', fechado. ✂️';
    botSeq([{ text: txt, delay: D.contextual }], stepDate);
  }

  // ─── 15. STEP: DATA ─────────────────────────────────────────

  function stepDate() {
    state.step = 'date';
    updateProgress('date');

    botSeq([
      { text: 'Qual dia você prefere?', delay: D.contextual },
      { text: 'Verificando disponibilidade nos próximos 30 dias…', delay: D.process },
    ], renderDatePicker);
  }

  function renderDatePicker() {
    const el = $actions();
    el.innerHTML = '';
    el.className = 'flex flex-col gap-2';

    const scroll   = document.createElement('div');
    scroll.className = 'flex gap-2 overflow-x-auto pb-2';

    const today    = new Date();
    const dayNames = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
    const monNames = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
    let   firstIso = null;

    for (let i = 0; i < 30; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      if (d.getDay() === 0) continue; // domingos fechados

      const iso   = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
      const slots = availableSlots(state.booking.barber, iso);
      const avail = slots.length > 0;
      if (!firstIso && avail) firstIso = iso;

      const chip = document.createElement('button');
      chip.className   = 'date-chip' + (!avail ? ' opacity-30 cursor-not-allowed' : '');
      chip.disabled    = !avail;
      chip.dataset.iso = iso;
      chip.innerHTML   =
        '<div class="font-sans-condensed text-[10px] uppercase tracking-wider text-chalk/50">' + dayNames[d.getDay()] + '</div>' +
        '<div class="font-sans-condensed text-xl font-bold my-0.5">' + d.getDate() + '</div>' +
        '<div class="font-sans-condensed text-[9px] uppercase tracking-wider opacity-55">' + monNames[d.getMonth()] + '</div>';

      chip.onclick = (isoVal => () => pickDate(isoVal, chip))(iso);
      scroll.appendChild(chip);
    }

    el.appendChild(scroll);

    // Botão voltar: vai para adicionais (preset ativo) ou seleção de barbeiro
    const back = document.createElement('button');
    back.className = 'chat-action-btn';
    back.textContent = '← Voltar';
    back.onclick = () => {
      addMessage('user', '← Voltar');
      state.booking.date = null;
      state.booking.time = null;
      clearButtons();
      if (PRESET_BARBER) { state.booking.barber = null; stepAddons(false); }
      else               { state.booking.barber = null; stepBarber(); }
    };
    el.appendChild(back);

    if (firstIso) {
      const firstChip = scroll.querySelector('[data-iso="' + firstIso + '"]');
      if (firstChip) pickDate(firstIso, firstChip, true);
    }
  }

  function pickDate(iso, chip, silent) {
    state.booking.date = iso;
    document.querySelectorAll('.date-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    renderTimeSlots(iso);
  }

  // ─── 16. STEP: HORÁRIO ──────────────────────────────────────

  function renderTimeSlots(iso) {
    const slots = availableSlots(state.booking.barber, iso);

    let section = document.getElementById('time-slots-section');
    if (!section) {
      section = document.createElement('div');
      section.id = 'time-slots-section';
      $actions().appendChild(section);
    }
    section.innerHTML = '';

    if (!slots.length) {
      section.innerHTML = '<p class="font-sans-condensed text-xs uppercase tracking-wider text-chalk/35 text-center py-2">Sem horários disponíveis neste dia</p>';
      return;
    }

    const lbl = document.createElement('div');
    lbl.className = 'font-sans-condensed text-[10px] uppercase tracking-wider text-chalk/45 font-bold mb-1.5';
    lbl.textContent = 'Horários — ' + fmtDateLabel(iso);
    section.appendChild(lbl);

    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-4 sm:grid-cols-6 gap-1.5';
    slots.forEach(slot => {
      const btn = document.createElement('button');
      btn.className = 'time-slot' + (state.booking.time === slot ? ' active' : '');
      btn.textContent = slot;
      btn.onclick = () => pickTime(slot);
      grid.appendChild(btn);
    });
    section.appendChild(grid);

    if (state.booking.time && slots.includes(state.booking.time)) appendConfirmTimeBtn();
  }

  function pickTime(slot) {
    state.booking.time = slot;
    state.step = 'time';
    updateProgress('time');
    document.querySelectorAll('.time-slot').forEach(b => b.classList.toggle('active', b.textContent === slot));
    appendConfirmTimeBtn();
  }

  function appendConfirmTimeBtn() {
    const existing = document.getElementById('confirm-time-btn');
    if (existing) existing.remove();
    const btn = document.createElement('button');
    btn.id        = 'confirm-time-btn';
    btn.className = 'chat-action-btn primary mt-1';
    btn.textContent = 'Confirmar — ' + state.booking.time;
    btn.onclick = () => {
      addMessage('user', fmtDateLabel(state.booking.date) + ' às ' + state.booking.time);
      clearButtons();
      botSeq([{ text: 'Esse horário é seu! ✂️', delay: D.contextual }], stepConfirm);
    };
    $actions().appendChild(btn);
  }

  // ─── 17. STEP: CONFIRMAÇÃO ──────────────────────────────────

  function stepConfirm() {
    state.step = 'confirm';
    updateProgress('confirm');

    const svc        = SERVICES_PRINCIPAL.find(s => s.id === state.booking.principal);
    const addonNames = state.booking.addons.map(id => { const a = SERVICES_ADDONS.find(x => x.id === id); return a ? a.name : id; });
    const barber     = BARBERS[state.booking.barber];

    let serviceRows = '';
    if (svc) serviceRows += '<div>✂️ ' + svc.name + '</div>';
    if (state.booking.principal === 'combo') serviceRows += '<div class="text-heritage-gold">🎁 Sobrancelha (Grátis)</div>';
    addonNames.forEach(n => { serviceRows += '<div>+ ' + n + '</div>'; });

    const summaryHtml =
      '<div class="space-y-1.5 text-xs">' +
        '<div class="font-sans-condensed uppercase text-heritage-red tracking-wider font-bold text-[10px] mb-2">Resumo do agendamento</div>' +
        '<div class="flex justify-between"><span class="text-chalk/55">Barbeiro</span><span class="font-bold">' + barber.name + '</span></div>' +
        '<div class="flex justify-between"><span class="text-chalk/55">Data</span><span class="font-bold">' + fmtDateLabel(state.booking.date) + '</span></div>' +
        '<div class="flex justify-between"><span class="text-chalk/55">Horário</span><span class="font-bold text-heritage-red">' + state.booking.time + '</span></div>' +
        '<div class="border-t border-chalk/10 pt-1.5 mt-1.5"><div class="text-chalk/55 mb-1">Serviços</div><div class="font-bold space-y-0.5">' + serviceRows + '</div></div>' +
        '<div class="flex justify-between border-t border-chalk/10 pt-1.5 mt-1.5"><span class="text-chalk/55">Duração</span><span>~' + totalDuration() + ' min</span></div>' +
        '<div class="flex justify-between"><span class="text-chalk/55 font-bold">Total estimado</span><span class="font-bold text-heritage-red text-sm">' + fmtPrice(totalPrice()) + '</span></div>' +
      '</div>';

    botSeq([
      { text: summaryHtml, delay: D.process },
      { text: 'Tudo certo? É só confirmar pelo WhatsApp. 📲', delay: D.contextual },
    ], () => {
      renderButtons([
        { label: '📲 Finalizar pelo WhatsApp', action: finalizeBooking, cls: 'wa' },
        { label: '↩ Alterar algo',             action: stepServiceCategory },
      ]);
    });
  }

  // ─── 18. FINALIZAÇÃO → WHATSAPP ─────────────────────────────

  function finalizeBooking() {
    const svc        = SERVICES_PRINCIPAL.find(s => s.id === state.booking.principal);
    const addonNames = state.booking.addons.map(id => { const a = SERVICES_ADDONS.find(x => x.id === id); return a ? a.name : id; });
    const barber     = BARBERS[state.booking.barber];
    const dateStr    = state.booking.date.split('-').reverse().join('/');
    const profile    = getSavedProfile();

    let servicesList = svc ? '• *' + svc.name + '*' : '';
    if (state.booking.principal === 'combo') servicesList += '\n• 🎁 Sobrancelha (Bônus Grátis)';
    addonNames.forEach(n => { servicesList += '\n• ' + n; });

    const msg =
      '💈 *AGENDAMENTO — MK E BALÃO*\n\n' +
      '👤 *Cliente:* ' + state.customer.name + '\n' +
      (profile ? '📱 *Contato:* ' + profile.phone + '\n' : '') +
      '✂️ *Barbeiro:* ' + (barber.id === 'qualquer' ? 'Primeiro Disponível' : barber.name) + '\n' +
      '📅 *Data:* ' + dateStr + ' às ' + state.booking.time + '\n\n' +
      '*Serviços:*\n' + (servicesList || '—') + '\n\n' +
      '💰 *Total estimado:* ' + fmtPrice(totalPrice()) + '\n\n' +
      '_Gostaria de confirmar esta reserva!_';

    // qualquer → roteado silenciosamente para Gabriel
    const phone = barber.id === 'qualquer' ? '5514998918483' : barber.phone;

    saveBookingHistory({
      barber:   barber.id === 'qualquer' ? 'Primeiro Disponível' : barber.name,
      date:     dateStr,
      time:     state.booking.time,
      services: (svc ? svc.name : '') + (addonNames.length ? ', ' + addonNames.join(', ') : ''),
      total:    totalPrice().toFixed(2)
    });

    clearButtons();
    playSound('confirm');

    botSeq([{ text: 'Abrindo o WhatsApp… ✓', delay: D.simple }], () => {
      setTimeout(() => {
        window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(msg), '_blank');
        stepSuccess();
      }, 300);
    });
  }

  // ─── 19. STEP: SUCESSO ──────────────────────────────────────

  function stepSuccess() {
    state.step = 'success';
    updateProgress('ok');
    botSeq([
      { text: 'Tudo certo, <strong>' + firstName() + '!</strong> 🎉 Agendamento enviado.', delay: D.simple },
      { text: 'Aguarde a confirmação do barbeiro pelo WhatsApp. Até lá! ✂️', delay: D.contextual },
    ], () => {
      renderButtons([
        { label: '+ Fazer outro agendamento', action: resetChat,       cls: 'primary' },
        { label: '📅 Ver meus agendamentos',  action: toggleHistory },
      ]);
    });
  }

  // ─── 20. LOCALSTORAGE / HISTÓRICO ───────────────────────────

  function getSavedProfile() {
    try { return JSON.parse(localStorage.getItem('mk_user_profile')); } catch (e) { return null; }
  }

  function saveBookingHistory(booking) {
    try {
      const history = JSON.parse(localStorage.getItem('mk_bookings') || '[]');
      history.unshift(Object.assign({ id: Date.now(), client: state.customer.name }, booking));
      localStorage.setItem('mk_bookings', JSON.stringify(history));
      updateHistoryBadge();
    } catch (e) {}
  }

  function updateHistoryBadge() {
    try {
      const history = JSON.parse(localStorage.getItem('mk_bookings') || '[]');
      const badge   = document.getElementById('badge-count');
      if (!badge) return;
      if (history.length) { badge.textContent = history.length; badge.classList.remove('hidden'); }
      else badge.classList.add('hidden');
    } catch (e) {}
  }

  function toggleHistory() {
    const modal  = document.getElementById('history-modal');
    const isOpen = !modal.classList.contains('hidden');
    modal.classList.toggle('hidden');

    if (!isOpen) {
      try {
        const history   = JSON.parse(localStorage.getItem('mk_bookings') || '[]');
        const container = document.getElementById('history-list');
        container.innerHTML = history.length === 0
          ? '<p class="text-chalk/45 font-sans-body text-xs text-center py-6">Nenhum agendamento salvo neste dispositivo.</p>'
          : history.map(item =>
              '<div class="border border-chalk/15 bg-midnight p-3 space-y-0.5">' +
                '<div class="flex justify-between items-start gap-2">' +
                  '<span class="font-sans-condensed font-bold uppercase text-chalk text-xs">' + item.services + '</span>' +
                  '<span class="font-sans-condensed font-bold text-heritage-red text-xs flex-shrink-0">R$ ' + item.total + '</span>' +
                '</div>' +
                '<p class="font-sans-body text-[11px] text-chalk/55">📅 ' + item.date + ' às ' + item.time + ' com <strong>' + item.barber + '</strong></p>' +
              '</div>'
            ).join('');
      } catch (e) {}
    }
  }

  // ─── 21. SOM ────────────────────────────────────────────────

  function toggleSound() {
    state.prefs.sound = !state.prefs.sound;
    try { localStorage.setItem('mk_sound_pref', state.prefs.sound); } catch (e) {}
    const btn = document.getElementById('btn-sound');
    if (btn) btn.textContent = state.prefs.sound ? '🔊' : '🔇';
  }

  // ─── 22. RESET ──────────────────────────────────────────────

  function resetChat() {
    state.step     = 'welcome';
    state.customer = { name: '', isKnown: false };
    state.booking  = { category: null, principal: null, addons: [], barber: null, date: null, time: null };
    $chat().innerHTML = '';
    clearButtons();
    stepWelcome();
  }

  // ─── 23. INIT ───────────────────────────────────────────────

  document.addEventListener('DOMContentLoaded', () => {
    try {
      const sp = localStorage.getItem('mk_sound_pref');
      if (sp !== null) state.prefs.sound = sp === 'true';
      const btn = document.getElementById('btn-sound');
      if (btn) btn.textContent = state.prefs.sound ? '🔊' : '🔇';
    } catch (e) {}
    updateHistoryBadge();
    stepWelcome();
  });

  // ─── 24. GLOBALS (somente o necessário para onclick inline) ──
  window.resetChat     = resetChat;
  window.toggleHistory = toggleHistory;
  window.toggleSound   = toggleSound;
  window._submitName   = _submitName;
  window._submitPhone  = _submitPhone;

})();
