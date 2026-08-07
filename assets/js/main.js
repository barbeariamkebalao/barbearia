/* ============================================================
   MK E BALÃO BARBEARIA — main.js
   Responsabilidade: comportamentos da landing page (index.html)

   Seções deste arquivo
   ──────────────────────────────────────────────────────────
   1. Navbar          — efeito scrolled ao rolar > 50px
   2. Mobile menu     — toggle + fechar ao clicar em link
   3. Scroll reveal   — IntersectionObserver para .reveal-element
   4. Booking modal   — abrir / fechar / submit (index.html)
   5. Hero parallax   — movimento suave do logo ao mover o mouse
   6. FAQ accordion   — abrir/fechar respostas (exclusive toggle)

   Padrão: IIFE para isolar escopo; apenas openModal/closeModal/
   submitForm ficam expostos globalmente via window.X (usados em
   onclick inline no HTML).
   ============================================================ */

(function () {
  'use strict';

  /* ──────────────────────────────────────────────────────────
     1. NAVBAR — adiciona classe .scrolled quando o usuário rola
        mais de 50px; a classe aplica sombra e comprime padding
        (definida no <style> inline do index.html)
  ────────────────────────────────────────────────────────── */
  const navbar = document.getElementById('navbar');
  if (navbar) {
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 50);
    });
  }

  /* ──────────────────────────────────────────────────────────
     2. MOBILE MENU — abre/fecha o menu hambúrguer; fecha
        automaticamente quando qualquer .mobile-link é clicado
  ────────────────────────────────────────────────────────── */
  const mobileBtn  = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');

  if (mobileBtn && mobileMenu) {
    mobileBtn.addEventListener('click', () => {
      mobileMenu.classList.toggle('hidden');
    });

    document.querySelectorAll('.mobile-link').forEach(link => {
      link.addEventListener('click', () => mobileMenu.classList.add('hidden'));
    });
  }

  /* ──────────────────────────────────────────────────────────
     3. SCROLL REVEAL — observa todos os .reveal-element da
        página; quando 15% do elemento entra na viewport, adiciona
        .is-visible que aciona a transição definida em animations.css
  ────────────────────────────────────────────────────────── */
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) entry.target.classList.add('is-visible');
      });
    },
    { threshold: 0.15 }
  );

  document.querySelectorAll('.reveal-element').forEach(el => revealObserver.observe(el));

  /* ──────────────────────────────────────────────────────────
     4. BOOKING MODAL — modal de agendamento rápido na index.html
        (o fluxo completo de 5 etapas fica em agendamento.html)

     openModal:  define display:flex ANTES de adicionar .open,
                 pois a transição CSS de opacity/scale só funciona
                 depois do elemento ser renderizado no DOM.
                 requestAnimationFrame garante um frame entre os dois.

     closeModal: remove .open (dispara fade-out CSS de 300ms) e
                 aguarda a mesma duração antes de ocultar com display:none.

     submitForm: chamado via onsubmit inline; exibe mensagem de sucesso.
  ────────────────────────────────────────────────────────── */
  const modal      = document.getElementById('booking-modal');
  const successMsg = document.getElementById('success-msg');

  function openModal() {
    window.location.href = 'assistente-agendameto.html';
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('open');
    setTimeout(() => { modal.style.display = 'none'; }, 300); // aguarda o fade-out CSS
  }

  function submitForm(e) {
    e.preventDefault();
    if (successMsg) successMsg.classList.remove('hidden');
  }

  if (modal) {
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); }); // clicar fora fecha
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  }

  // Expõe para atributos onclick no HTML
  window.openModal  = openModal;
  window.closeModal = closeModal;
  window.submitForm = submitForm;

  /* ──────────────────────────────────────────────────────────
     PORTAL — roteia para hub (logado) ou login (não logado).
     irParaHub: usado pelo ícone de grade no navbar e no menu mobile.
     entrarComoBarbeiro: botões da Área do Barbeiro — acesso rápido
       que seta a sessão via seleção de nome (sem senha).
  ────────────────────────────────────────────────────────── */
  function irParaHub() {
    const destino = sessionStorage.getItem('mk_portal_user') ? 'hub.html' : 'login.html';
    window.location.href = destino;
  }

  function entrarComoBarbeiro(user) {
    sessionStorage.setItem('mk_portal_user', user);
    window.location.href = 'hub.html';
  }

  window.irParaHub         = irParaHub;
  window.entrarComoMK      = () => entrarComoBarbeiro('maikon');
  window.entrarComoGabriel = () => entrarComoBarbeiro('gabriel');
  window.entrarComoDaniel  = () => entrarComoBarbeiro('balao');

  /* ──────────────────────────────────────────────────────────
     5. HERO PARALLAX — move o logo levemente na direção oposta
        ao cursor, criando profundidade.

     Ativo apenas em pointer:fine (mouse físico) para não
     interferir em touch. O offset máximo é ±14px horizontal
     e ±10px vertical, calculado como fração normalizada da
     posição do cursor em relação ao centro da viewport.

     requestAnimationFrame evita jank descartando chamadas
     intermediárias quando o mouse se move rápido.
  ────────────────────────────────────────────────────────── */
  const heroLogo = document.querySelector('.hero-logo');
  if (heroLogo && window.matchMedia('(pointer: fine)').matches) {
    let heroRaf = null;
    document.addEventListener('mousemove', (e) => {
      if (heroRaf) cancelAnimationFrame(heroRaf);
      heroRaf = requestAnimationFrame(() => {
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight * 0.45;
        const dx = (e.clientX - cx) / cx;          // -1 a +1 (eixo X)
        const dy = (e.clientY - cy) / window.innerHeight; // fração eixo Y
        heroLogo.style.transform = `translate(${dx * 14}px, ${dy * 10}px)`;
      });
    });
  }

  /* ──────────────────────────────────────────────────────────
     6. BEFORE & AFTER SLIDER — arraste a máquina para revelar
        o corte. Suporta mouse e touch. A posição do handle
        define a largura da camada "antes" via style.width.
        A máquina vibra durante o arraste (classe .cutting).
  ────────────────────────────────────────────────────────── */
  (function () {
    const wrapper = document.getElementById('ba-wrapper');
    const before  = document.getElementById('ba-before');
    const handle  = document.getElementById('ba-handle');
    const clipper = document.getElementById('ba-clipper');
    if (!wrapper || !before || !handle || !clipper) return;

    let dragging = false;

    function setPos(clientX) {
      const rect = wrapper.getBoundingClientRect();
      const pct  = Math.max(2, Math.min(98, ((clientX - rect.left) / rect.width) * 100));
      before.style.width  = pct + '%';
      handle.style.left   = pct + '%';
    }

    function startDrag(x) { dragging = true; clipper.classList.add('cutting'); setPos(x); }
    function moveDrag(x)  { if (dragging) setPos(x); }
    function endDrag()    { dragging = false; clipper.classList.remove('cutting'); }

    wrapper.addEventListener('mousedown',  e => startDrag(e.clientX));
    document.addEventListener('mousemove', e => moveDrag(e.clientX));
    document.addEventListener('mouseup',   endDrag);

    wrapper.addEventListener('touchstart', e => startDrag(e.touches[0].clientX), { passive: true });
    document.addEventListener('touchmove', e => { if (dragging) setPos(e.touches[0].clientX); }, { passive: true });
    document.addEventListener('touchend',  endDrag);

    // Dica de interação após 1.8s
    setTimeout(() => {
      clipper.classList.add('hint');
      clipper.addEventListener('animationend', () => clipper.classList.remove('hint'), { once: true });
    }, 1800);
  })();

  /* ──────────────────────────────────────────────────────────
     7. FAQ ACCORDION — toggle exclusivo: ao abrir um item,
        fecha todos os outros. Clicar no item aberto o fecha.
  ────────────────────────────────────────────────────────── */
  document.querySelectorAll('.faq-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const answer = btn.nextElementSibling;
      const icon   = btn.querySelector('.faq-icon');
      const isOpen = answer.classList.contains('active');

      // Fecha todos os itens
      document.querySelectorAll('.faq-answer').forEach(a => a.classList.remove('active'));
      document.querySelectorAll('.faq-icon').forEach(i => i.classList.remove('active'));

      // Reabre o clicado (somente se estava fechado)
      if (!isOpen) {
        answer.classList.add('active');
        icon.classList.add('active');
      }
    });
  });

})();
