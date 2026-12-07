/* Tela de carregamento inicial: aguarda os recursos principais e evita espera infinita. */
(() => {
    "use strict";

    const root = document.documentElement;
    const loader = document.getElementById("page-loader");

    if (!loader || !root.classList.contains("page-loading")) return;

    const minimumVisibleTime = 720;
    const maximumWaitTime = 4200;
    const startedAt = performance.now();
    let released = false;
    let fallbackTimer = 0;

    function releaseLoader() {
        if (released) return;
        released = true;
        window.clearTimeout(fallbackTimer);

        const remainingTime = Math.max(
            0,
            minimumVisibleTime - (performance.now() - startedAt)
        );

        window.setTimeout(() => {
            root.classList.remove("page-loading");
            root.classList.add("page-loaded", "page-entered");
            document.dispatchEvent(new Event("page:entered"));
        }, remainingTime);
    }

    fallbackTimer = window.setTimeout(releaseLoader, maximumWaitTime);

    if (document.readyState === "complete") {
        releaseLoader();
    } else {
        window.addEventListener("load", releaseLoader, { once: true });
    }
})();

/* Aba em segundo plano: congela animações em andamento e retoma ao voltar (sem reiniciá-las). */
document.addEventListener("visibilitychange", () => {
    document.documentElement.classList.toggle("page-hidden", document.hidden);
});

/* Revelação progressiva: começa depois que a tela inicial de carregamento sai. */
(() => {
    "use strict";

    const root = document.documentElement;
    const desktopPointer = window.matchMedia("(min-width: 761px) and (hover: hover) and (pointer: fine)");

    function initializeReveal() {
        if (!root.classList.contains("page-reveal-ready")) return;

        const revealTargets = document.querySelectorAll(".section-header, .gift-grid__item, .site-footer");

        /* Com "reduzir movimento" a revelação continua (só em fade, via CSS); só pula
           a animação quando o navegador não tem IntersectionObserver. */
        if (!("IntersectionObserver" in window)) {
            revealTargets.forEach((element) => element.classList.add("is-visible"));
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-visible");
                    if (!desktopPointer.matches) observer.unobserve(entry.target);
                } else {
                    // Ao sair da área observada por cima ou por baixo, prepara a próxima entrada.
                    entry.target.classList.remove("is-visible");
                }
            });
        }, {
            root: null,
            /* Mouse: o item só entra quando já está 10% dentro da tela. Toque: começa 12% antes de
               chegar à tela, para o conteúdo já estar animando quando o dedo o alcança. */
            rootMargin: desktopPointer.matches ? "-10% 0px -10% 0px" : "0px 0px 12% 0px",
            threshold: 0.01
        });

        /* Em "lite" o escalonamento usa só 2 colunas de atraso: menos itens em movimento ao mesmo tempo. */
        const staggerColumns = root.classList.contains("perf-lite") ? 2 : (desktopPointer.matches ? 4 : 2);
        const staggerStep = staggerColumns === 4 ? 85 : 55;

        let itemIndex = 0;
        revealTargets.forEach((element) => {
            const isCard = element.classList.contains("gift-grid__item");
            const delay = (itemIndex % staggerColumns) * staggerStep;

            if (isCard) {
                element.style.setProperty("--reveal-delay", `${delay}ms`);
                itemIndex += 1;
            } else {
                element.style.setProperty("--reveal-delay", "0ms");
            }
            observer.observe(element);
        });
    }

    if (root.classList.contains("page-loading")) {
        document.addEventListener("page:entered", initializeReveal, { once: true });
    } else {
        initializeReveal();
    }
})();

/*
 * QR Code Model 2 encoder, byte mode, error correction level M.
 * This compact implementation adapts algorithmic portions of the QR Code
 * generator by Project Nayuki (MIT License):
 * https://www.nayuki.io/page/qr-code-generator-library
 *
 * Copyright (c) Project Nayuki.
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
const QrPix = (() => {
  const ECC_PER_BLOCK_M = [-1,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28];
  const NUM_BLOCKS_M = [-1,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49];

  function appendBits(value, length, out) {
    for (let i = length - 1; i >= 0; i--) out.push((value >>> i) & 1);
  }
  function rawDataModules(version) {
    let result = (16 * version + 128) * version + 64;
    if (version >= 2) {
      const numAlign = Math.floor(version / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (version >= 7) result -= 36;
    }
    return result;
  }
  function dataCodewords(version) {
    const rawCodewords = Math.floor(rawDataModules(version) / 8);
    return rawCodewords - ECC_PER_BLOCK_M[version] * NUM_BLOCKS_M[version];
  }
  function gfMultiply(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }
  function rsDivisor(degree) {
    const result = new Array(degree).fill(0);
    result[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < result.length; j++) {
        result[j] = gfMultiply(result[j], root);
        if (j + 1 < result.length) result[j] ^= result[j + 1];
      }
      root = gfMultiply(root, 2);
    }
    return result;
  }
  function rsRemainder(data, divisor) {
    const result = new Array(divisor.length).fill(0);
    for (const byte of data) {
      const factor = byte ^ result.shift();
      result.push(0);
      for (let i = 0; i < divisor.length; i++) result[i] ^= gfMultiply(divisor[i], factor);
    }
    return result;
  }
  function addEccAndInterleave(data, version) {
    const numBlocks = NUM_BLOCKS_M[version];
    const eccLen = ECC_PER_BLOCK_M[version];
    const rawCodewords = Math.floor(rawDataModules(version) / 8);
    const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
    const shortBlockLen = Math.floor(rawCodewords / numBlocks);
    const divisor = rsDivisor(eccLen);
    const blocks = [];
    let offset = 0;
    for (let i = 0; i < numBlocks; i++) {
      const dataLen = shortBlockLen - eccLen + (i < numShortBlocks ? 0 : 1);
      const blockData = data.slice(offset, offset + dataLen);
      offset += dataLen;
      const ecc = rsRemainder(blockData, divisor);
      if (i < numShortBlocks) blockData.push(0);
      blocks.push(blockData.concat(ecc));
    }
    const result = [];
    for (let i = 0; i < blocks[0].length; i++) {
      for (let j = 0; j < blocks.length; j++) {
        if (i !== shortBlockLen - eccLen || j >= numShortBlocks) result.push(blocks[j][i]);
      }
    }
    return result;
  }
  function makeDataCodewords(bytes, version) {
    const capacityBits = dataCodewords(version) * 8;
    const bits = [];
    appendBits(0x4, 4, bits); // Byte mode
    appendBits(bytes.length, version <= 9 ? 8 : 16, bits);
    for (const byte of bytes) appendBits(byte, 8, bits);
    if (bits.length > capacityBits) throw new Error('Código Pix muito longo para gerar o QR Code.');
    appendBits(0, Math.min(4, capacityBits - bits.length), bits);
    while (bits.length % 8 !== 0) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let value = 0;
      for (let j = 0; j < 8; j++) value = (value << 1) | bits[i + j];
      data.push(value);
    }
    for (let pad = 0xEC; data.length < capacityBits / 8; pad ^= 0xEC ^ 0x11) data.push(pad);
    return data;
  }
  function makeMatrix(bytes) {
    let version = 1;
    for (; version <= 40; version++) {
      const countBits = version <= 9 ? 8 : 16;
      const required = 4 + countBits + bytes.length * 8;
      if (bytes.length < (1 << countBits) && required <= dataCodewords(version) * 8) break;
    }
    if (version > 40) throw new Error('O conteúdo Pix excede o limite de tamanho do QR Code.');
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Array(size).fill(false));
    const isFunction = Array.from({ length: size }, () => new Array(size).fill(false));
    const setFunction = (x, y, dark) => { modules[y][x] = !!dark; isFunction[y][x] = true; };

    // Timing patterns
    for (let i = 0; i < size; i++) {
      setFunction(6, i, i % 2 === 0);
      setFunction(i, 6, i % 2 === 0);
    }
    // Finder patterns and separators
    const drawFinder = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const x = cx + dx, y = cy + dy;
          if (x >= 0 && x < size && y >= 0 && y < size) {
            const distance = Math.max(Math.abs(dx), Math.abs(dy));
            setFunction(x, y, distance !== 2 && distance !== 4);
          }
        }
      }
    };
    drawFinder(3, 3);
    drawFinder(size - 4, 3);
    drawFinder(3, size - 4);

    // Alignment patterns
    let alignPositions = [];
    if (version > 1) {
      const count = Math.floor(version / 7) + 2;
      const step = Math.floor((version * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
      alignPositions = [6];
      for (let pos = size - 7; alignPositions.length < count; pos -= step) alignPositions.splice(1, 0, pos);
    }
    for (let i = 0; i < alignPositions.length; i++) {
      for (let j = 0; j < alignPositions.length; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === alignPositions.length - 1) || (i === alignPositions.length - 1 && j === 0)) continue;
        const cx = alignPositions[i], cy = alignPositions[j];
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          setFunction(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }

    const drawFormatBits = (mask) => {
      // Error-correction level M has format bits 00.
      const data = mask;
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const bits = ((data << 10) | rem) ^ 0x5412;
      const getBit = (v, i) => ((v >>> i) & 1) !== 0;
      for (let i = 0; i <= 5; i++) setFunction(8, i, getBit(bits, i));
      setFunction(8, 7, getBit(bits, 6));
      setFunction(8, 8, getBit(bits, 7));
      setFunction(7, 8, getBit(bits, 8));
      for (let i = 9; i < 15; i++) setFunction(14 - i, 8, getBit(bits, i));
      for (let i = 0; i < 8; i++) setFunction(size - 1 - i, 8, getBit(bits, i));
      for (let i = 8; i < 15; i++) setFunction(8, size - 15 + i, getBit(bits, i));
      setFunction(8, size - 8, true);
    };
    const drawVersion = () => {
      if (version < 7) return;
      let rem = version;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      const bits = (version << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const dark = ((bits >>> i) & 1) !== 0;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunction(a, b, dark);
        setFunction(b, a, dark);
      }
    };

    drawFormatBits(0);
    drawVersion();
    const allCodewords = addEccAndInterleave(makeDataCodewords(bytes, version), version);

    // Place data bits in the standard two-column zigzag pattern.
    let bitIndex = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!isFunction[y][x] && bitIndex < allCodewords.length * 8) {
            modules[y][x] = ((allCodewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) !== 0;
            bitIndex++;
          }
        }
      }
    }

    // Mask 0 is a standards-compliant QR mask pattern.
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!isFunction[y][x] && (x + y) % 2 === 0) modules[y][x] = !modules[y][x];
      }
    }
    drawFormatBits(0);
    return modules;
  }
  function toSvg(text) {
    const bytes = Array.from(new TextEncoder().encode(text));
    const matrix = makeMatrix(bytes);
    const size = matrix.length;
    const quiet = 4;
    const path = [];
    // Módulos escuros vizinhos na mesma linha viram um único retângulo: o desenho é idêntico,
    // mas o SVG fica bem menor e é mais barato de interpretar e rasterizar.
    for (let y = 0; y < size; y++) {
      let x = 0;
      while (x < size) {
        if (!matrix[y][x]) { x++; continue; }
        let run = 1;
        while (x + run < size && matrix[y][x + run]) run++;
        path.push(`M${x + quiet},${y + quiet}h${run}v1h-${run}z`);
        x += run;
      }
    }
    const full = size + quiet * 2;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" role="img" aria-label="QR Code Pix" shape-rendering="crispEdges"><rect width="${full}" height="${full}" fill="#fff"/><path d="${path.join('')}" fill="#111"/></svg>`;
  }
  return { toSvg };
})();


/* Dados de recebimento. Valores não informados no HTML original são mantidos como campos de configuração. */
const PIX_CONFIG = Object.freeze({
    key: "d5e30fe7-2a9a-4deb-b7e5-2db449927ede",
    receiverName: "ARTHUR ABREU SCHIMANSKI D",
    /* Apenas exibição no modal; o código Pix usa receiverName (limite de 25 caracteres). */
    receiverDisplayName: "ARTHUR ABREU SCHIMANSKI DA SILVA",
    merchantCity: "SAO PAULO"
});

(() => {
    "use strict";

    const dialog = document.getElementById("pix-modal");
    const modalPanel = dialog?.querySelector(".pix-modal__panel");
    const giftNameElement = document.getElementById("pix-gift-name");
    const receiverElement = document.getElementById("pix-receiver-name");
    const amountElement = document.getElementById("pix-gift-amount");
    const qrContainer = document.getElementById("pix-qr-container");
    const pixCodeField = document.getElementById("pix-code");
    const copyButton = document.getElementById("pix-copy-button");
    const copyStatus = document.getElementById("pix-copy-status");
    const configNotice = document.getElementById("pix-config-notice");
    const closeButton = dialog?.querySelector(".pix-modal__close");

    if (!dialog || !modalPanel || !giftNameElement || !pixCodeField || !copyButton) return;

    let returnFocusElement = null;
    let closeTimer = null;
    let isClosing = false;
    let currentPixCode = "";

    const money = new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL"
    });

    function isPixConfigured() {
        const key = String(PIX_CONFIG.key || "").trim();
        const receiver = String(PIX_CONFIG.receiverName || "").trim();
        const city = String(PIX_CONFIG.merchantCity || "").trim();
        return Boolean(
            key && receiver && city &&
            !/INSIRA_SUA_CHAVE_PIX|CHAVE_PIX_AQUI/i.test(key) &&
            !/NOME DO RECEBEDOR|NOME_AQUI/i.test(receiver) &&
            !/SUA CIDADE|CIDADE_AQUI/i.test(city)
        );
    }

    function normalizePixField(value, maxLength, fieldLabel) {
        const normalized = String(value)
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^A-Za-z0-9 ]/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .toUpperCase();
        if (!normalized || normalized.length > maxLength) {
            throw new Error(`${fieldLabel} deve ter entre 1 e ${maxLength} caracteres.`);
        }
        return normalized;
    }

    function tlv(id, value) {
        const text = String(value);
        const length = new TextEncoder().encode(text).length;
        if (length > 99) throw new Error("Um campo do código Pix excedeu o tamanho permitido.");
        return id + String(length).padStart(2, "0") + text;
    }

    function crc16Ccitt(text) {
        let crc = 0xFFFF;
        for (let i = 0; i < text.length; i++) {
            crc ^= text.charCodeAt(i) << 8;
            for (let bit = 0; bit < 8; bit++) {
                crc = (crc & 0x8000)
                    ? ((crc << 1) ^ 0x1021) & 0xFFFF
                    : (crc << 1) & 0xFFFF;
            }
        }
        return crc.toString(16).toUpperCase().padStart(4, "0");
    }

    function createPixPayload(amount, transactionId) {
        if (!isPixConfigured()) {
            throw new Error("O recebimento via Pix ainda não foi configurado com a chave e os dados reais do recebedor.");
        }

        const key = String(PIX_CONFIG.key).trim();
        if (key.length > 77) throw new Error("A chave Pix informada excede o tamanho permitido.");

        const receiverName = normalizePixField(PIX_CONFIG.receiverName, 25, "O nome do recebedor");
        const merchantCity = normalizePixField(PIX_CONFIG.merchantCity, 15, "A cidade do recebedor");
        const formattedAmount = Number(amount).toFixed(2);
        if (!Number.isFinite(Number(formattedAmount)) || Number(formattedAmount) <= 0) {
            throw new Error("O valor deste presente não é válido para pagamento Pix.");
        }

        const txid = String(transactionId || "PRESENTE")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^A-Za-z0-9]/g, "")
            .toUpperCase()
            .slice(0, 25) || "PRESENTE";

        const merchantAccount = tlv("00", "br.gov.bcb.pix") + tlv("01", key);
        let payload = "000201" +
            tlv("26", merchantAccount) +
            tlv("52", "0000") +
            tlv("53", "986") +
            tlv("54", formattedAmount) +
            tlv("58", "BR") +
            tlv("59", receiverName) +
            tlv("60", merchantCity) +
            tlv("62", tlv("05", txid)) +
            "6304";

        payload += crc16Ccitt(payload);
        return payload;
    }

    function setQrPlaceholder(message) {
        qrContainer.replaceChildren();
        const placeholder = document.createElement("div");
        placeholder.className = "pix-modal__qr-placeholder";
        placeholder.textContent = message;
        qrContainer.appendChild(placeholder);
    }

    function setCopyStatus(message, isError = false) {
        copyStatus.textContent = message;
        copyStatus.classList.toggle("is-error", isError);
    }

    /* O QR Code é calculado uma vez por presente e guardado: o cálculo acontece quando o dedo ou o
       mouse chega ao botão (antes do clique), e não no meio da animação de abertura do modal. */
    const pixCache = new Map();

    function preparePix(amount, txid) {
        const key = `${amount}|${txid}`;
        let entry = pixCache.get(key);
        if (!entry) {
            const payload = createPixPayload(amount, txid);
            entry = { payload, svg: QrPix.toSvg(payload) };
            pixCache.set(key, entry); // erros de configuração não entram no cache (a função lança antes)
        }
        return entry;
    }

    function warmPix(event) {
        const trigger = event.target instanceof Element ? event.target.closest("[data-pix-open]") : null;
        if (!trigger) return;
        try {
            preparePix(Number(trigger.dataset.amount), trigger.dataset.txid || trigger.dataset.giftName || "Presente");
        } catch (error) { /* o erro é exibido ao abrir o modal */ }
    }

    function openPixModal(trigger) {
        if (dialog.open) return;
        returnFocusElement = trigger;
        isClosing = false;
        clearTimeout(closeTimer);
        dialog.classList.remove("is-closing");

        const giftName = trigger.dataset.giftName || "Presente";
        const amount = Number(trigger.dataset.amount);
        const txid = trigger.dataset.txid || giftName;

        giftNameElement.textContent = giftName;
        receiverElement.textContent = PIX_CONFIG.receiverDisplayName || PIX_CONFIG.receiverName || "Nome do recebedor não configurado";
        amountElement.textContent = Number.isFinite(amount) ? money.format(amount) : "Valor não informado";
        pixCodeField.value = "";
        currentPixCode = "";
        copyButton.disabled = true;
        setCopyStatus("");

        try {
            const { payload, svg } = preparePix(amount, txid);
            qrContainer.innerHTML = svg;
            pixCodeField.value = payload;
            currentPixCode = payload;
            copyButton.disabled = false;
            configNotice.hidden = true;
        } catch (error) {
            setQrPlaceholder("QR Code indisponível até que os dados reais de recebimento Pix sejam configurados.");
            configNotice.textContent = error.message;
            configNotice.hidden = false;
        }

        modalPanel.scrollTop = 0;
        document.documentElement.classList.add("modal-open");
        dialog.showModal();
        requestAnimationFrame(() => closeButton?.focus());
    }

    function closePixModal() {
        if (!dialog.open || isClosing) return;
        isClosing = true;
        dialog.classList.add("is-closing");
        clearTimeout(closeTimer);

        /* A animação fecha o diálogo ao terminar; o timeout é apenas uma proteção. */
        closeTimer = window.setTimeout(() => {
            if (dialog.open) dialog.close();
        }, 520);
    }

    async function copyPixCode() {
        if (!currentPixCode) return;
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(currentPixCode);
            } else {
                pixCodeField.focus();
                pixCodeField.select();
                pixCodeField.setSelectionRange(0, pixCodeField.value.length);
                const copied = document.execCommand("copy");
                if (!copied) throw new Error("Não foi possível copiar automaticamente.");
            }
            setCopyStatus("✓ Código Pix copiado com sucesso!");
        } catch (error) {
            setCopyStatus("Não foi possível copiar automaticamente. Selecione e copie o código acima.", true);
            pixCodeField.focus();
            pixCodeField.select();
        }
    }

    document.addEventListener("pointerover", warmPix, { passive: true });
    document.addEventListener("touchstart", warmPix, { passive: true });
    document.addEventListener("focusin", warmPix);

    /* Abre o modal somente pelos botões de pagamento Pix. */
    document.addEventListener("click", (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const trigger = target?.closest("[data-pix-open]");
        if (trigger) openPixModal(trigger);
    });

    /* Os dois controles de fechamento usam a mesma rotina e evitam duplo acionamento. */
    dialog.querySelectorAll("[data-pix-close]").forEach((control) => {
        control.addEventListener("click", (event) => {
            event.preventDefault();
            closePixModal();
        });
    });

    /* Fecha apenas quando o toque começa E termina no backdrop. Sem isso, selecionar o
       código Pix e soltar o mouse fora do painel disparava um clique no <dialog> e
       fechava o modal no meio da cópia. */
    let pointerStartedOnBackdrop = false;

    dialog.addEventListener("pointerdown", (event) => {
        pointerStartedOnBackdrop = event.target === dialog;
    });

    dialog.addEventListener("click", (event) => {
        const startedOnBackdrop = pointerStartedOnBackdrop;
        pointerStartedOnBackdrop = false;
        if (event.target === dialog && startedOnBackdrop) closePixModal();
    });

    dialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        closePixModal();
    });

    dialog.addEventListener("animationend", (event) => {
        if (event.target !== dialog || !isClosing) return;
        if (event.animationName === "pix-modal-out" ||
            event.animationName === "pix-modal-mobile-out" ||
            event.animationName === "pix-modal-fade-out") {
            clearTimeout(closeTimer);
            if (dialog.open) dialog.close();
        }
    });

    dialog.addEventListener("close", () => {
        document.documentElement.classList.remove("modal-open");
        clearTimeout(closeTimer);
        dialog.classList.remove("is-closing");
        isClosing = false;
        if (returnFocusElement && document.contains(returnFocusElement)) {
            returnFocusElement.focus({ preventScroll: true });
        }
    });

    copyButton.addEventListener("click", copyPixCode);
})();

/* Retorno ao toque (substitui o hover do mouse): o cartão ou botão "afunda" levemente enquanto o
   dedo está sobre ele. Só aparece depois de ~80 ms e é cancelado se o dedo se mover ou se o
   navegador assumir o gesto como rolagem (pointercancel), então rolar sobre os cartões não pisca.
   Um toque rápido (< 80 ms) mostra o efeito por um instante ao soltar. */
(() => {
    "use strict";

    const PRESS_DELAY = 80;
    const MIN_VISIBLE = 140;
    const MOVE_TOLERANCE = 8;

    let target = null;
    let timer = 0;
    let releaseTimer = 0;
    let pressedAt = 0;
    let startX = 0;
    let startY = 0;

    function press() {
        if (!target) return;
        window.clearTimeout(timer);
        timer = 0;
        pressedAt = performance.now();
        target.classList.add("is-pressed");
    }

    function release(showQuickTap) {
        const element = target;
        target = null;
        if (!element) return;

        if (timer) {
            window.clearTimeout(timer);
            timer = 0;
            if (!showQuickTap) return;
            // toque rápido: mostra o retorno por um instante
            element.classList.add("is-pressed");
            pressedAt = performance.now();
        }

        const remaining = Math.max(0, MIN_VISIBLE - (performance.now() - pressedAt));
        window.clearTimeout(releaseTimer);
        releaseTimer = window.setTimeout(() => element.classList.remove("is-pressed"), remaining);
    }

    document.addEventListener("pointerdown", (event) => {
        if (event.pointerType === "mouse") return;
        const source = event.target instanceof Element ? event.target : null;
        const found = source?.closest(".gift-card__button, .gift-card");
        if (!found) return;

        window.clearTimeout(releaseTimer);
        if (target && target !== found) target.classList.remove("is-pressed");
        target = found;
        startX = event.clientX;
        startY = event.clientY;
        timer = window.setTimeout(press, PRESS_DELAY);
    }, { passive: true });

    document.addEventListener("pointermove", (event) => {
        if (!target) return;
        if (Math.hypot(event.clientX - startX, event.clientY - startY) > MOVE_TOLERANCE) {
            window.clearTimeout(timer);
            timer = 0;
            target.classList.remove("is-pressed");
            target = null;
        }
    }, { passive: true });

    document.addEventListener("pointerup", () => release(true), { passive: true });
    document.addEventListener("pointercancel", () => release(false), { passive: true });
})();

/* Revela a historia apenas depois de rolar e entrar na area visivel. */
(() => {
    const card = document.querySelector(".story-card");
    if (!card || !("IntersectionObserver" in window)) return;
    let intersecting = false;
    const reveal = () => {
        if (intersecting && window.scrollY > 8) {
            card.classList.add("is-visible");
            observer.disconnect();
            window.removeEventListener("scroll", reveal);
        }
    };
    const observer = new IntersectionObserver(entries => {
        intersecting = entries[0].isIntersecting;
        reveal();
    }, { threshold: 0.05 });
    document.documentElement.classList.add("story-reveal-ready");
    observer.observe(card);
    window.addEventListener("scroll", reveal, { passive: true });
})();
