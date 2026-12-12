/**
 * SMART LAND BOUNDARY & PIN MARKER STUDIO INTEGRATION
 * จัดการหน้าต่างโมดูลตีเส้นที่ดิน ปักหลักหมุด และคำนวณพื้นที่สิ่งปลูกสร้าง
 * พร้อมเชื่อมต่อการดึงรูปและส่งรูปเข้าช่อง Checklist เว็บหลักโดยตรง (เช่น B36, B37)
 */

(function () {
  'use strict';

  let isLandMarkerLoaded = false;
  let isMaximized = false;
  let pendingTargetSlotCode = 'B36';

  // เปิดโมดอลตีเส้นที่ดิน & ปักหลักหมุด
  function openLandMarkerModal(slotCode = null, slotPhotos = null) {
    const modal = document.getElementById('landMarkerModal');
    const iframe = document.getElementById('landMarkerIframe');
    const slotSelect = document.getElementById('landMarkerTargetSlotSelect');
    if (!modal) return;

    if (slotCode) {
      pendingTargetSlotCode = slotCode;
    }

    populateLandMarkerSlotSelect(pendingTargetSlotCode);

    const sendPayloadToIframe = () => {
      if (!iframe || !iframe.contentWindow) return;
      const chosenCode = (slotSelect && slotSelect.value) || pendingTargetSlotCode || 'B36';
      const allSlots = typeof window.getAllSlots === 'function' ? window.getAllSlots() : [];
      const targetSlot = allSlots.find((s) => s.code === chosenCode);
      const slotName = targetSlot ? targetSlot.targetName : 'รูปหลักประกัน';

      if (Array.isArray(slotPhotos) && slotPhotos.length > 0) {
        iframe.contentWindow.postMessage(
          {
            action: 'loadPhotosFromMainApp',
            slotCode: chosenCode,
            slotName: slotName,
            photos: slotPhotos,
          },
          '*'
        );
      } else {
        iframe.contentWindow.postMessage(
          {
            action: 'setTargetSlotFromMainApp',
            slotCode: chosenCode,
            slotName: slotName,
          },
          '*'
        );
      }
    };

    // Lazy load iframe เมื่อเปิดครั้งแรก เพื่อประหยัดทรัพยากรเครื่อง
    if (iframe && !isLandMarkerLoaded) {
      const targetSrc = iframe.getAttribute('data-src') || 'smart_land_boundary_pin_marker.html';
      iframe.onload = () => {
        setTimeout(sendPayloadToIframe, 150);
      };
      iframe.src = targetSrc;
      isLandMarkerLoaded = true;
    } else {
      setTimeout(sendPayloadToIframe, 80);
    }

    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  // เติมรายการช่องเอกสารลงใน Dropdown เลือกช่องปลายทาง
  function populateLandMarkerSlotSelect(selectedCode = 'B36') {
    const slotSelect = document.getElementById('landMarkerTargetSlotSelect');
    if (!slotSelect) return;

    const allSlots = typeof window.getAllSlots === 'function' ? window.getAllSlots() : [];
    if (allSlots.length === 0) return;

    slotSelect.innerHTML = '';

    // จัดลำดับให้ช่องที่เกี่ยวกับที่ดิน/หลักประกัน (B36, B37, B201 ฯลฯ) ขึ้นก่อน
    const priorityCodes = ['B36', 'B37', 'C201', 'B201', 'B212'];
    const sortedSlots = [...allSlots].sort((a, b) => {
      const idxA = priorityCodes.indexOf(a.code);
      const idxB = priorityCodes.indexOf(b.code);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return 0;
    });

    sortedSlots.forEach((slot) => {
      const opt = document.createElement('option');
      opt.value = slot.code;
      opt.textContent = `[${slot.code}] ${slot.targetName}`;
      if (slot.code === selectedCode) {
        opt.selected = true;
      }
      slotSelect.appendChild(opt);
    });
  }

  // ปิดโมดอลตีเส้นที่ดิน & ปักหลักหมุด
  function closeLandMarkerModal() {
    const modal = document.getElementById('landMarkerModal');
    if (!modal) return;

    modal.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  // สลับขนาดหน้าต่าง (ขยายเต็มจอ / คืนค่าขนาดปกติ)
  function toggleMaximizeLandMarkerModal() {
    const container = document.getElementById('landMarkerModalContainer');
    const maxIcon = document.getElementById('landMarkerMaxIcon');
    if (!container) return;

    isMaximized = !isMaximized;
    if (isMaximized) {
      container.classList.remove('max-w-7xl', 'h-[92vh]', 'rounded-3xl', 'my-auto');
      container.classList.add('w-full', 'h-full', 'rounded-none', 'm-0');
      if (maxIcon) maxIcon.setAttribute('data-lucide', 'minimize-2');
    } else {
      container.classList.add('max-w-7xl', 'h-[92vh]', 'rounded-3xl', 'my-auto');
      container.classList.remove('w-full', 'h-full', 'rounded-none', 'm-0');
      if (maxIcon) maxIcon.setAttribute('data-lucide', 'maximize-2');
    }

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  // แปลง DataURL เป็น File Object
  function dataUrlToFileObject(dataUrl, filename) {
    const arr = dataUrl.split(',');
    const mimeMatch = arr[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
  }

  // รับรูปภาพที่ตีเส้นแล้วจาก iframe มาแนบเข้าช่องเอกสารในเว็บหลัก
  async function handleAttachPhotosFromLandMarker(slotCode, photos) {
    if (!Array.isArray(photos) || photos.length === 0) return;

    const slotSelect = document.getElementById('landMarkerTargetSlotSelect');
    const finalSlotCode = (slotSelect && slotSelect.value) || slotCode || 'B36';

    const allSlots = typeof window.getAllSlots === 'function' ? window.getAllSlots() : [];
    let targetSlot = allSlots.find((s) => s.code === finalSlotCode);

    // ถ้ายังไม่ได้อยู่ในหมวดที่มีช่องนั้น ให้ใช้ช่องแรกของหมวด B หรือสร้างไฟล์แนบลงช่องที่เลือก
    if (!targetSlot && allSlots.length > 0) {
      targetSlot = allSlots.find((s) => s.group && s.group.startsWith('B')) || allSlots[0];
    }

    if (!targetSlot) {
      if (typeof window.showToast === 'function') {
        window.showToast('ไม่พบช่องเอกสารปลายทาง กรุณาเลือกประเภทสินเชื่อก่อน', 'error');
      }
      return;
    }

    // ยืนยันประเภทสินเชื่ออัตโนมัติหากผู้ใช้ส่งรูปเข้าช่องโดยตรง
    if (window.state) {
      window.state.isTypeConfirmed = true;
    }

    const fileList = photos.map((p, idx) =>
      dataUrlToFileObject(p.dataUrl, p.name || `รูปตีเส้นที่ดิน_${idx + 1}.jpg`)
    );

    if (typeof window.attachFilesToSlotById === 'function') {
      await window.attachFilesToSlotById(targetSlot.id, fileList);
      closeLandMarkerModal();

      // เลื่อนหน้าจอไปยังการ์ดช่องเอกสารที่เพิ่งแนบ
      setTimeout(() => {
        const cardEl = document.getElementById(`card_${targetSlot.id}`);
        if (cardEl) {
          cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 250);
    }
  }

  // ตั้งค่า Event Listeners
  function initLandMarkerStudio() {
    // ปุ่มที่ Top Header Bar
    const btnHeader = document.getElementById('btnOpenLandMarkerModal');
    if (btnHeader) {
      btnHeader.addEventListener('click', () => openLandMarkerModal());
    }

    // ปุ่มใน Hamburger Side Menu
    const btnMenu = document.getElementById('btnOpenLandMarkerModalMenu');
    if (btnMenu) {
      btnMenu.addEventListener('click', () => {
        const hamburgerOverlay = document.getElementById('hamburgerMenuOverlay');
        if (hamburgerOverlay) {
          hamburgerOverlay.style.opacity = '0';
          const panel = document.getElementById('hamburgerMenuPanel');
          if (panel) {
            panel.classList.remove('translate-x-0');
            panel.classList.add('translate-x-full');
          }
          setTimeout(() => {
            hamburgerOverlay.classList.add('hidden');
          }, 250);
        }
        openLandMarkerModal();
      });
    }

    // เมื่อเปลี่ยนช่องเอกสารปลายทางใน Header ของ Modal ให้แจ้ง iframe ทันที
    const slotSelect = document.getElementById('landMarkerTargetSlotSelect');
    if (slotSelect) {
      slotSelect.addEventListener('change', () => {
        pendingTargetSlotCode = slotSelect.value;
        const iframe = document.getElementById('landMarkerIframe');
        if (iframe && iframe.contentWindow) {
          const allSlots = typeof window.getAllSlots === 'function' ? window.getAllSlots() : [];
          const targetSlot = allSlots.find((s) => s.code === pendingTargetSlotCode);
          iframe.contentWindow.postMessage(
            {
              action: 'setTargetSlotFromMainApp',
              slotCode: pendingTargetSlotCode,
              slotName: targetSlot ? targetSlot.targetName : '',
            },
            '*'
          );
        }
      });
    }

    // ปุ่มปิดหน้าต่าง
    const btnClose = document.getElementById('btnCloseLandMarkerModal');
    if (btnClose) {
      btnClose.addEventListener('click', closeLandMarkerModal);
    }

    // ปุ่มขยายเต็มจอ
    const btnToggleMax = document.getElementById('btnToggleMaxLandMarkerModal');
    if (btnToggleMax) {
      btnToggleMax.addEventListener('click', toggleMaximizeLandMarkerModal);
    }

    // ปิดเมื่อคลิกที่พื้นหลัง Overlay
    const modal = document.getElementById('landMarkerModal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          closeLandMarkerModal();
        }
      });
    }

    // ปิดเมื่อกดปุ่ม Escape (Esc)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
        closeLandMarkerModal();
      }
    });

    // รับคำสั่ง postMessage จากภายใน iframe
    window.addEventListener('message', (event) => {
      if (!event.data) return;
      if (event.data.action === 'closeLandMarkerModal') {
        closeLandMarkerModal();
      } else if (event.data.action === 'attachLandMarkerPhotos') {
        handleAttachPhotosFromLandMarker(event.data.slotCode, event.data.photos);
      }
    });
  }

  // Expose ฟังก์ชันสู่ Global Scope
  window.LandMarkerStudio = {
    open: openLandMarkerModal,
    close: closeLandMarkerModal,
    toggleMaximize: toggleMaximizeLandMarkerModal,
  };

  window.openLandMarkerModal = openLandMarkerModal;
  window.closeLandMarkerModal = closeLandMarkerModal;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLandMarkerStudio);
  } else {
    initLandMarkerStudio();
  }
})();

