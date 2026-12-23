/* ==========================================================================
   CampusDrive — GSAP 3 + ScrollTrigger Interactions (Pure Vanilla JS)
   ========================================================================== */

(() => {
  'use strict';

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouchDevice =
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0;

  // --------------------------------------------------------------------------
  // 1. Navbar scroll glass + Mobile drawer + Smooth Anchor Scrolling
  // --------------------------------------------------------------------------
  const navbar = document.getElementById('navbar');
  const menuToggle = document.getElementById('menuToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');

  function updateNavbar() {
    if (!navbar) return;
    navbar.classList.toggle('is-scrolled', window.scrollY > 18);
  }
  updateNavbar();
  window.addEventListener('scroll', updateNavbar, { passive: true });

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
      menuToggle.setAttribute('aria-expanded', String(!expanded));
      mobileDrawer.hidden = expanded;
    });
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        menuToggle.setAttribute('aria-expanded', 'false');
        mobileDrawer.hidden = true;
      });
    });
  }

  // Live Share TTL demo countdown (purely illustrative on the hero card)
  const countdownEl = document.getElementById('heroCountdown');
  if (countdownEl) {
    let remainingSec = 9 * 60 + 58;
    const tick = () => {
      remainingSec = remainingSec > 0 ? remainingSec - 1 : 10 * 60;
      const m = String(Math.floor(remainingSec / 60)).padStart(2, '0');
      const s = String(remainingSec % 60).padStart(2, '0');
      countdownEl.textContent = `${m}:${s}`;
    };
    const timerId = window.setInterval(tick, 1000);
    window.addEventListener('pagehide', () => window.clearInterval(timerId), { once: true });
  }

  // --------------------------------------------------------------------------
  // 2. Interactive Workspace Preview Tabs
  // --------------------------------------------------------------------------
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabPanels = document.querySelectorAll('.tab-panel');
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      tabButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      tabPanels.forEach((panel) => {
        const show = panel.dataset.panel === target;
        panel.hidden = !show;
        panel.classList.toggle('is-active', show);
        if (show && window.gsap && !prefersReduced) {
          window.gsap.fromTo(
            panel,
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out', clearProps: 'transform' }
          );
        }
      });
    });
  });

  // --------------------------------------------------------------------------
  // 3. Subtle Hero Particles (lightweight, capped at 16 for laptop FPS)
  // --------------------------------------------------------------------------
  const particleField = document.getElementById('particleField');
  const particles = [];
  if (particleField) {
    const count = prefersReduced ? 8 : 16;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('span');
      dot.className = 'bg-particle';
      const size = 2 + (i % 3);
      dot.style.width = `${size}px`;
      dot.style.height = `${size}px`;
      dot.style.left = `${8 + ((i * 17) % 84)}%`;
      dot.style.top = `${10 + ((i * 29) % 78)}%`;
      dot.style.background = i % 2 === 0 ? '#60a5fa' : '#a78bfa';
      frag.appendChild(dot);
      particles.push(dot);
    }
    particleField.appendChild(frag);
  }

  // Feature card spotlight glow (pointer only)
  if (!isTouchDevice) {
    document.querySelectorAll('.spotlight-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      });
    });
  }

  // --------------------------------------------------------------------------
  // 4. Interactive Hero Upload Dropdown (Demo + Live Authenticated Upload)
  // --------------------------------------------------------------------------
  (() => {
    const QUOTA_BYTES = 15 * 1024 * 1024;
    const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png', '.pdf'];
    const ALLOWED_MIMES = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];

    const wrap = document.getElementById('heroUploadWrap');
    const toggleBtn = document.getElementById('uploadDropdownBtn');
    const panel = document.getElementById('uploadDropdownPanel');
    const modeHint = document.getElementById('uploadModeHint');
    const modeChip = document.getElementById('uploadModeChip');
    const wsRow = document.getElementById('uploadWorkspaceRow');
    const wsSelect = document.getElementById('uploadWorkspaceSelect');
    const quotaMini = document.getElementById('uploadQuotaMini');
    const dropZone = document.getElementById('heroDropZone');
    const fileInput = document.getElementById('heroFileInput');
    const previewBox = document.getElementById('uploadPreviewBox');
    const previewThumb = document.getElementById('uploadPreviewThumb');
    const previewName = document.getElementById('uploadPreviewName');
    const previewMeta = document.getElementById('uploadPreviewMeta');
    const clearBtn = document.getElementById('uploadClearBtn');
    const progressWrap = document.getElementById('uploadProgressWrap');
    const progressLabel = document.getElementById('uploadProgressLabel');
    const progressText = document.getElementById('uploadProgressText');
    const progressFill = document.getElementById('uploadProgressFill');
    const feedback = document.getElementById('uploadFeedback');
    const submitBtn = document.getElementById('uploadSubmitBtn');
    const flyingToken = document.getElementById('flyingUploadToken');
    const flyingImg = document.getElementById('flyingUploadImg');
    const flyingBadge = document.getElementById('flyingUploadBadge');
    const cloudCore = document.getElementById('cloudCore');
    const heroQuotaFill = document.getElementById('heroQuotaFill');

    if (!wrap || !toggleBtn || !panel || !dropZone || !fileInput) return;

    let selectedFile = null;
    let previewObjectUrl = null;
    let tenants = [];
    let isAuthenticated = false;
    let isUploading = false;

    const formatBytes = (bytes) => {
      if (!bytes) return '0 B';
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };

    const showFeedback = (msg, type) => {
      feedback.textContent = msg;
      feedback.className = `upload-feedback ${type === 'error' ? 'is-error' : 'is-success'}`;
      feedback.hidden = false;
    };

    const clearFeedback = () => {
      feedback.hidden = true;
      feedback.textContent = '';
    };

    const setProgress = (pct, label) => {
      progressWrap.hidden = false;
      progressFill.style.width = `${pct}%`;
      progressText.textContent = `${Math.round(pct)}%`;
      if (label) progressLabel.textContent = label;
    };

    const updateQuotaUI = () => {
      const active = tenants.find((t) => t.id === wsSelect.value);
      if (!active) return;
      const usedMB = (active.usedBytes / (1024 * 1024)).toFixed(2);
      const remMB = (active.remainingBytes / (1024 * 1024)).toFixed(2);
      quotaMini.textContent = `${usedMB} / 15.00 MB used • ${remMB} MB remaining`;
      if (heroQuotaFill && active.usagePercent !== undefined) {
        heroQuotaFill.style.width = `${Math.min(100, active.usagePercent)}%`;
      }
    };

    async function syncAuthState() {
      const token = localStorage.getItem('cd_token');
      if (!token) {
        isAuthenticated = false;
        wsRow.hidden = true;
        modeHint.textContent = 'Demo Mode • Simulated upload (open Dashboard for live vault)';
        modeChip.textContent = 'Demo';
        modeChip.className = 'chip chip--blue';
        submitBtn.querySelector('span').textContent = 'Run Demo Upload';
        return;
      }
      try {
        const res = await fetch('/api/tenants', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Session expired');
        const data = await res.json();
        tenants = data.tenants || [];
        isAuthenticated = true;
        modeHint.textContent = 'Authenticated • Uploads to Supabase Storage';
        modeChip.textContent = 'Live Vault';
        modeChip.className = 'chip chip--green';
        submitBtn.querySelector('span').textContent = 'Upload to Cloud';

        if (tenants.length > 0) {
          wsRow.hidden = false;
          wsSelect.innerHTML = tenants
            .map((t) => `<option value="${t.id}">${t.name} (${t.role})</option>`)
            .join('');
          const savedId = localStorage.getItem('cd_active_tenant');
          if (savedId && tenants.some((t) => t.id === savedId)) {
            wsSelect.value = savedId;
          }
          updateQuotaUI();
        } else {
          wsRow.hidden = true;
          showFeedback('No club workspace found. Create or join one in Dashboard first.', 'error');
        }
      } catch {
        isAuthenticated = false;
        wsRow.hidden = true;
        modeHint.textContent = 'Demo Mode • Simulated upload (open Dashboard for live vault)';
        modeChip.textContent = 'Demo';
        modeChip.className = 'chip chip--blue';
        submitBtn.querySelector('span').textContent = 'Run Demo Upload';
      }
    }

    wsSelect.addEventListener('change', () => {
      localStorage.setItem('cd_active_tenant', wsSelect.value);
      updateQuotaUI();
      clearFeedback();
    });

    const openPanel = () => {
      panel.hidden = false;
      toggleBtn.setAttribute('aria-expanded', 'true');
      syncAuthState();
      if (window.gsap && !prefersReduced) {
        window.gsap.fromTo(
          panel,
          { opacity: 0, y: -10, scale: 0.97 },
          { opacity: 1, y: 0, scale: 1, duration: 0.28, ease: 'power2.out', clearProps: 'transform' }
        );
      }
    };

    const closePanel = () => {
      if (panel.hidden) return;
      toggleBtn.setAttribute('aria-expanded', 'false');
      panel.hidden = true;
    };

    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (panel.hidden) openPanel();
      else closePanel();
    });

    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) closePanel();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closePanel();
    });

    const clearSelectedFile = () => {
      selectedFile = null;
      fileInput.value = '';
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
      }
      previewBox.hidden = true;
      previewThumb.innerHTML = '';
      progressWrap.hidden = true;
      submitBtn.disabled = true;
    };

    clearBtn.addEventListener('click', () => {
      clearSelectedFile();
      clearFeedback();
    });

    const handleFileSelect = (file) => {
      clearFeedback();
      progressWrap.hidden = true;
      if (!file) return;

      const lowerName = file.name.toLowerCase();
      const validExt = ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext));
      const validMime = !file.type || ALLOWED_MIMES.includes(file.type.toLowerCase());

      if (!validExt || !validMime) {
        clearSelectedFile();
        showFeedback('Unsupported file type. Please choose a JPG, PNG, or PDF file.', 'error');
        return;
      }

      if (file.size === 0) {
        clearSelectedFile();
        showFeedback('The selected file is empty (0 bytes).', 'error');
        return;
      }

      if (file.size > QUOTA_BYTES) {
        clearSelectedFile();
        showFeedback(
          `File size (${formatBytes(file.size)}) exceeds the 15 MB CampusDrive workspace limit.`,
          'error'
        );
        return;
      }

      if (isAuthenticated && tenants.length > 0) {
        const active = tenants.find((t) => t.id === wsSelect.value);
        if (active && file.size > active.remainingBytes) {
          clearSelectedFile();
          showFeedback(
            `Insufficient workspace quota: "${active.name}" has ${formatBytes(active.remainingBytes)} remaining.`,
            'error'
          );
          return;
        }
      }

      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
      selectedFile = file;
      const isPdf = lowerName.endsWith('.pdf');

      if (isPdf) {
        previewThumb.innerHTML = '<span>PDF</span>';
      } else {
        previewObjectUrl = URL.createObjectURL(file);
        const img = document.createElement('img');
        img.src = previewObjectUrl;
        img.alt = file.name;
        previewThumb.innerHTML = '';
        previewThumb.appendChild(img);
      }

      previewName.textContent = file.name;
      previewMeta.textContent = `${formatBytes(file.size)} • ${isPdf ? 'PDF Document' : 'Image Preview'}`;
      previewBox.hidden = false;
      submitBtn.disabled = false;

      if (window.gsap && !prefersReduced) {
        window.gsap.fromTo(previewBox, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.25 });
      }
    };

    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener('change', (e) => handleFileSelect(e.target.files?.[0]));

    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('is-dragover');
    });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('is-dragover'));
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('is-dragover');
      handleFileSelect(e.dataTransfer?.files?.[0]);
    });

    const animateFileIntoCloud = () => {
      if (!window.gsap || prefersReduced || !flyingToken || !cloudCore) return;
      const isPdf = selectedFile.name.toLowerCase().endsWith('.pdf');
      if (isPdf || !previewObjectUrl) {
        flyingImg.hidden = true;
        flyingBadge.hidden = false;
        flyingBadge.textContent = 'PDF';
      } else {
        flyingImg.src = previewObjectUrl;
        flyingImg.hidden = false;
        flyingBadge.hidden = true;
      }

      flyingToken.hidden = false;
      window.gsap.killTweensOf(flyingToken);
      const tl = window.gsap.timeline({
        onComplete: () => {
          flyingToken.hidden = true;
        },
      });
      tl.fromTo(
        flyingToken,
        { x: -165, y: 120, scale: 1.05, rotation: -8, opacity: 0 },
        { x: -75, y: 55, scale: 1, rotation: 4, opacity: 1, duration: 0.35, ease: 'power2.out' }
      )
        .to(flyingToken, {
          x: 0,
          y: -12,
          scale: 0.28,
          rotation: 12,
          opacity: 0,
          duration: 0.65,
          ease: 'power3.in',
        })
        .to(
          cloudCore,
          { scale: 1.09, duration: 0.22, yoyo: true, repeat: 1, ease: 'power2.out' },
          '-=0.14'
        );
    };

    submitBtn.addEventListener('click', () => {
      if (!selectedFile || isUploading) return;
      clearFeedback();
      isUploading = true;
      submitBtn.disabled = true;
      animateFileIntoCloud();

      if (!isAuthenticated) {
        // Demo mode for unauthenticated visitors (never writes to server/Supabase)
        setProgress(0, 'Simulating cloud upload...');
        const proxy = { pct: 0 };
        const finishDemo = () => {
          isUploading = false;
          submitBtn.disabled = false;
          showFeedback(
            `Demo upload complete for "${selectedFile.name}"! Open the Dashboard to upload and manage real files in the cloud vault.`,
            'success'
          );
        };
        if (window.gsap && !prefersReduced) {
          window.gsap.to(proxy, {
            pct: 100,
            duration: 1.15,
            ease: 'power2.out',
            onUpdate: () => setProgress(proxy.pct, 'Streaming preview to cloud...'),
            onComplete: finishDemo,
          });
        } else {
          setProgress(100, 'Demo preview complete');
          finishDemo();
        }
        return;
      }

      // Live authenticated upload to CampusDrive backend & Supabase Storage
      const tenantId = wsSelect.value;
      if (!tenantId) {
        isUploading = false;
        submitBtn.disabled = false;
        showFeedback('Please create or join a club workspace in Dashboard before uploading.', 'error');
        return;
      }

      const token = localStorage.getItem('cd_token');
      const formData = new FormData();
      formData.append('tenantId', tenantId);
      formData.append('file', selectedFile);

      setProgress(5, 'Validating signature & streaming to Supabase...');
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/files', true);
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable) {
          const pct = Math.min(95, Math.round((evt.loaded / evt.total) * 100));
          setProgress(pct, 'Uploading to private bucket...');
        }
      };

      xhr.onload = () => {
        isUploading = false;
        submitBtn.disabled = false;
        let data = {};
        try {
          data = JSON.parse(xhr.responseText || '{}');
        } catch {
          data = {};
        }

        if (xhr.status >= 200 && xhr.status < 300) {
          setProgress(100, 'Stored in Supabase Vault');
          if (data.quota) {
            tenants = tenants.map((t) =>
              t.id === tenantId ? { ...t, ...data.quota } : t
            );
            updateQuotaUI();
          }
          const ver = data.version?.versionNumber ? ` (v${data.version.versionNumber})` : '';
          showFeedback(
            `Uploaded "${data.file?.name || selectedFile.name}"${ver} to your club workspace!`,
            'success'
          );
        } else {
          progressWrap.hidden = true;
          showFeedback(data.error || `Upload failed (HTTP ${xhr.status}).`, 'error');
        }
      };

      xhr.onerror = () => {
        isUploading = false;
        submitBtn.disabled = false;
        progressWrap.hidden = true;
        showFeedback('Network error while uploading. Ensure the backend server is running.', 'error');
      };

      xhr.send(formData);
    });
  })();

  // Graceful fallback if GSAP failed to load or user prefers reduced motion
  if (!window.gsap || prefersReduced) {
    const quotaFill = document.getElementById('heroQuotaFill');
    if (quotaFill) quotaFill.style.width = '62.6%';
    const stepsFill = document.getElementById('stepsLineFill');
    if (stepsFill) stepsFill.style.transform = 'scaleX(1)';
    document.querySelectorAll('.count-up').forEach((el) => {
      el.textContent = `${el.dataset.target}${el.dataset.suffix || ''}`;
    });
    return;
  }

  const gsap = window.gsap;
  if (window.ScrollTrigger) {
    gsap.registerPlugin(window.ScrollTrigger);
  }

  const ctx = gsap.context(() => {
    // ------------------------------------------------------------------------
    // A. Coordinated Hero Entrance Timeline
    // ------------------------------------------------------------------------
    const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    heroTl
      .from('.navbar', { y: -24, opacity: 0, duration: 0.55 })
      .from('.hero-badge', { y: 18, opacity: 0, duration: 0.5 }, '-=0.35')
      .from('.reveal-word', { yPercent: 112, opacity: 0, duration: 0.8, stagger: 0.12 }, '-=0.25')
      .from('.hero__subtitle', { y: 20, opacity: 0, duration: 0.6 }, '-=0.45')
      .from('.hero__cta .btn', { y: 18, opacity: 0, duration: 0.5, stagger: 0.1, clearProps: 'transform' }, '-=0.38')
      .from('.trust-pill', { y: 12, opacity: 0, duration: 0.42, stagger: 0.08 }, '-=0.32')
      .from(
        '.hero-stage',
        { scale: 0.86, rotate: -4, opacity: 0, duration: 0.95, ease: 'power3.out' },
        '-=0.85'
      )
      .from(
        '.float-doc--pdf',
        { x: -36, y: -16, opacity: 0, duration: 0.55 },
        '-=0.45'
      )
      .from(
        '.float-doc--folder',
        { y: -32, opacity: 0, duration: 0.5 },
        '-=0.45'
      )
      .from(
        '.float-doc--png',
        { x: 36, y: -16, opacity: 0, duration: 0.55 },
        '-=0.45'
      )
      .from(
        '.float-doc--docx',
        { x: -32, y: 26, opacity: 0, duration: 0.55 },
        '-=0.45'
      )
      .from(
        '.hero-card--share',
        { x: 26, y: -24, opacity: 0, duration: 0.55 },
        '-=0.45'
      )
      .from(
        '.hero-card--storage',
        { x: 34, y: 26, opacity: 0, duration: 0.6 },
        '-=0.45'
      )
      .from(
        '.hero-card--security',
        { x: -24, y: 28, opacity: 0, duration: 0.55 },
        '-=0.45'
      )
      .to('#heroQuotaFill', { width: '62.6%', duration: 1.2, ease: 'power2.out' }, '-=0.35');

    // ------------------------------------------------------------------------
    // B. Continuous Subtle Ambient Animations
    // ------------------------------------------------------------------------
    // Central cloud gentle hover
    gsap.to('#cloudCore', {
      y: -12,
      duration: 3.1,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });

    // Cloud upload arrow pulse
    gsap.to('.cloud-upload-arrow', {
      y: -5,
      duration: 1.35,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });

    // Pulsing cloud halos
    gsap.to('.cloud-core__pulse, .cloud-halo--inner', {
      scale: 1.12,
      opacity: 0.72,
      duration: 2.6,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
      stagger: 0.4,
    });

    // Orbiting docs & floating UI cards (independent phases)
    const floatTargets = [
      { sel: '.float-doc--pdf', y: -11, x: 5, dur: 3.4, rot: -2 },
      { sel: '.float-doc--folder', y: 9, x: -4, dur: 3.8, rot: 1.5 },
      { sel: '.float-doc--png', y: -10, x: -6, dur: 3.6, rot: 2 },
      { sel: '.float-doc--docx', y: 10, x: 5, dur: 4.1, rot: -1.5 },
      { sel: '.hero-card--storage', y: -9, x: 0, dur: 3.9, rot: 0 },
      { sel: '.hero-card--security', y: 7, x: 0, dur: 4.3, rot: 0 },
      { sel: '.hero-card--share', y: -8, x: 0, dur: 3.5, rot: 0 },
    ];
    floatTargets.forEach((item, idx) => {
      gsap.to(item.sel, {
        y: item.y,
        x: item.x,
        rotation: item.rot,
        duration: item.dur,
        delay: idx * 0.18,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    });

    // Animated dashed connection lines flowing toward the central cloud
    gsap.to('.conn-line', {
      strokeDashoffset: -52,
      duration: 2.8,
      repeat: -1,
      ease: 'none',
    });

    // Upload packets gliding along each quadratic path toward the cloud
    const paths = document.querySelectorAll('.conn-line');
    const packets = document.querySelectorAll('.upload-packet');
    packets.forEach((packet, idx) => {
      const path = paths[idx];
      if (!path || !path.getTotalLength) return;
      const totalLen = path.getTotalLength();
      const proxy = { t: 0 };
      gsap.to(proxy, {
        t: 1,
        duration: 2.3 + idx * 0.32,
        delay: idx * 0.45,
        repeat: -1,
        ease: 'power1.inOut',
        onUpdate: () => {
          const pt = path.getPointAtLength(proxy.t * totalLen);
          packet.setAttribute('cx', pt.x.toFixed(1));
          packet.setAttribute('cy', pt.y.toFixed(1));
          const fade = proxy.t < 0.12 ? proxy.t / 0.12 : proxy.t > 0.85 ? (1 - proxy.t) / 0.15 : 1;
          packet.style.opacity = String(fade);
        },
      });
    });

    // Subtle floating background particles
    particles.forEach((dot, i) => {
      gsap.to(dot, {
        y: i % 2 === 0 ? -18 : 18,
        x: i % 3 === 0 ? 12 : -10,
        opacity: 0.25 + (i % 4) * 0.16,
        duration: 3 + (i % 4) * 0.9,
        delay: (i % 5) * 0.25,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    });

    // Security orbital rings subtle rotation
    gsap.to('.shield-ring--1', { rotation: 360, duration: 36, repeat: -1, ease: 'none' });
    gsap.to('.shield-ring--2', { rotation: -360, duration: 28, repeat: -1, ease: 'none' });

    // ------------------------------------------------------------------------
    // C. Mouse Parallax, Cursor Glow & Magnetic Buttons (Desktop Only)
    // ------------------------------------------------------------------------
    if (!isTouchDevice) {
      const glow = document.getElementById('cursorGlow');
      if (glow) {
        const glowX = gsap.quickTo(glow, 'x', { duration: 0.55, ease: 'power3.out' });
        const glowY = gsap.quickTo(glow, 'y', { duration: 0.55, ease: 'power3.out' });
        window.addEventListener(
          'pointermove',
          (e) => {
            glowX(e.clientX);
            glowY(e.clientY);
            glow.style.opacity = '1';
          },
          { passive: true }
        );
      }

      const heroSection = document.getElementById('hero');
      const heroStage = document.getElementById('heroStage');
      const layers = Array.from(document.querySelectorAll('.stage-layer[data-depth]')).map((el) => ({
        depth: parseFloat(el.dataset.depth || '0.3'),
        x: gsap.quickTo(el, 'x', { duration: 0.7, ease: 'power3.out' }),
        y: gsap.quickTo(el, 'y', { duration: 0.7, ease: 'power3.out' }),
      }));

      const stageRotY = heroStage ? gsap.quickTo(heroStage, 'rotationY', { duration: 0.8, ease: 'power3.out' }) : null;
      const stageRotX = heroStage ? gsap.quickTo(heroStage, 'rotationX', { duration: 0.8, ease: 'power3.out' }) : null;

      if (heroSection && layers.length) {
        heroSection.addEventListener(
          'pointermove',
          (e) => {
            const nx = (e.clientX / window.innerWidth - 0.5) * 2;
            const ny = (e.clientY / window.innerHeight - 0.5) * 2;
            layers.forEach((l) => {
              l.x(nx * 24 * l.depth);
              l.y(ny * 18 * l.depth);
            });
            if (stageRotY && stageRotX) {
              stageRotY(nx * 5.5);
              stageRotX(-ny * 4.5);
            }
          },
          { passive: true }
        );
        heroSection.addEventListener('pointerleave', () => {
          layers.forEach((l) => {
            l.x(0);
            l.y(0);
          });
          if (stageRotY && stageRotX) {
            stageRotY(0);
            stageRotX(0);
          }
        });
      }

      // Magnetic hover effect on CTA buttons
      document.querySelectorAll('.magnetic').forEach((btn) => {
        const bx = gsap.quickTo(btn, 'x', { duration: 0.3, ease: 'power3.out' });
        const by = gsap.quickTo(btn, 'y', { duration: 0.3, ease: 'power3.out' });
        btn.addEventListener('pointermove', (e) => {
          const rect = btn.getBoundingClientRect();
          const dx = e.clientX - (rect.left + rect.width / 2);
          const dy = e.clientY - (rect.top + rect.height / 2);
          bx(dx * 0.18);
          by(dy * 0.22);
        });
        btn.addEventListener('pointerleave', () => {
          bx(0);
          by(0);
        });
      });
    }

    // ------------------------------------------------------------------------
    // D. ScrollTrigger Section Reveals & Interactive Draws
    // ------------------------------------------------------------------------
    if (window.ScrollTrigger) {
      // Section headings
      gsap.utils.toArray('.section-head').forEach((head) => {
        gsap.from(head.children, {
          y: 26,
          opacity: 0,
          duration: 0.65,
          stagger: 0.1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: head,
            start: 'top 84%',
            once: true,
          },
        });
      });

      // Count-up statistics
      gsap.utils.toArray('.count-up').forEach((el) => {
        const target = parseFloat(el.dataset.target || '0');
        const suffix = el.dataset.suffix || '';
        const counter = { val: 0 };
        gsap.to(counter, {
          val: target,
          duration: 1.4,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
          onUpdate: () => {
            el.textContent = `${Math.round(counter.val)}${suffix}`;
          },
        });
      });

      // Staggered feature cards
      gsap.from('.feature-card', {
        y: 34,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: '.features-grid',
          start: 'top 82%',
          once: true,
        },
      });

      // Progressive workflow line + steps
      gsap.to('#stepsLineFill', {
        scaleX: 1,
        duration: 1.15,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '.steps-wrapper',
          start: 'top 78%',
          once: true,
        },
      });
      gsap.from('.step-card', {
        y: 32,
        opacity: 0,
        duration: 0.65,
        stagger: 0.16,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '.steps-grid',
          start: 'top 82%',
          once: true,
        },
      });

      // Interactive workspace frame entrance
      gsap.from('#workspaceFrame', {
        y: 44,
        scale: 0.96,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '#workspaceFrame',
          start: 'top 84%',
          once: true,
        },
      });

      // Security cinematic split entrance
      gsap.from('.shield-core', {
        scale: 0.72,
        opacity: 0,
        duration: 0.8,
        ease: 'back.out(1.4)',
        scrollTrigger: {
          trigger: '#security',
          start: 'top 78%',
          once: true,
        },
      });
      gsap.from('.sec-chip', {
        scale: 0.8,
        opacity: 0,
        duration: 0.5,
        stagger: 0.1,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '#security',
          start: 'top 74%',
          once: true,
        },
      });
      gsap.from('.security-item', {
        x: 28,
        opacity: 0,
        duration: 0.55,
        stagger: 0.1,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '.security-list',
          start: 'top 82%',
          once: true,
        },
      });

      // Analytics SVG line draw & area fade + donut reveal
      const areaLine = document.getElementById('analyticsAreaLine');
      if (areaLine && areaLine.getTotalLength) {
        const len = areaLine.getTotalLength();
        gsap.set(areaLine, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(areaLine, {
          strokeDashoffset: 0,
          duration: 1.5,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '#analytics',
            start: 'top 78%',
            once: true,
          },
        });
      }
      gsap.from('#analyticsAreaFill', {
        opacity: 0,
        duration: 1.2,
        delay: 0.3,
        scrollTrigger: {
          trigger: '#analytics',
          start: 'top 78%',
          once: true,
        },
      });
      gsap.from('.donut-seg', {
        opacity: 0,
        scale: 0.88,
        transformOrigin: '90px 90px',
        duration: 0.65,
        stagger: 0.12,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '.donut-wrap',
          start: 'top 85%',
          once: true,
        },
      });

      // Final CTA Banner
      gsap.from('#ctaBanner', {
        y: 36,
        scale: 0.96,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '#ctaBanner',
          start: 'top 85%',
          once: true,
        },
      });
    }
  });

  // Clean up ScrollTrigger & GSAP animations on unload
  window.addEventListener('pagehide', () => {
    ctx.revert();
    if (window.ScrollTrigger) {
      window.ScrollTrigger.getAll().forEach((st) => st.kill());
    }
  });
})();
