(function () {
  const IMG_URL = '/Gemini_Generated_Image_0b0f18c318c3f432.jpeg';

  // 6张卡片的精准裁切坐标与对应搜索关键词
  const PLAYLISTS = [
    { name: '抖音热歌榜', keyword: '抖音热歌', pos: '6.5% 11%' },
    { name: '华语经典老歌', keyword: '华语经典', pos: '50% 11%' },
    { name: '粤语金曲馆', keyword: '粤语', pos: '93.5% 11%' },
    { name: '车载无损 DJ', keyword: '车载DJ', pos: '6.5% 89%' },
    { name: '深夜情绪民谣', keyword: '民谣', pos: '50% 89%' },
    { name: '飙升新歌榜', keyword: '热歌', pos: '93.5% 89%' }
  ];

  // 注入样式
  const style = document.createElement('style');
  style.textContent = `
    #cm-pl-trigger {
      position: fixed; right: 20px; bottom: 90px; z-index: 9990;
      padding: 10px 16px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.18);
      background: linear-gradient(135deg, #10b981, #0ea5e9); color: #fff;
      font-size: 13px; font-weight: 600; cursor: pointer;
      box-shadow: 0 8px 24px rgba(16, 185, 129, 0.35); transition: transform .2s;
    }
    #cm-pl-trigger:hover { transform: translateY(-2px) scale(1.03); }
    #cm-pl-modal {
      position: fixed; inset: 0; z-index: 9995; display: none;
      align-items: center; justify-content: center;
      background: rgba(8, 12, 20, 0.82); backdrop-filter: blur(12px);
      font-family: system-ui, -apple-system, sans-serif;
    }
    .cm-pl-box {
      width: 920px; max-width: 94vw; max-height: 88vh; overflow-y: auto;
      background: #111827; border: 1px solid rgba(255,255,255,0.1);
      border-radius: 18px; padding: 22px; box-shadow: 0 24px 60px rgba(0,0,0,0.65);
    }
    .cm-pl-head {
      display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px;
    }
    .cm-pl-head h3 { margin: 0; color: #fff; font-size: 18px; }
    .cm-pl-close {
      background: rgba(255,255,255,0.08); border: none; color: #cbd5e1;
      width: 32px; height: 32px; border-radius: 50%; cursor: pointer; font-size: 18px;
    }
    .cm-pl-grid {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px;
    }
    @media (max-width: 720px) {
      .cm-pl-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
    }
    .cm-pl-card {
      aspect-ratio: 16 / 10; border-radius: 14px; cursor: pointer;
      background-image: url('${IMG_URL}');
      background-size: 336% 238%; background-repeat: no-repeat;
      border: 1px solid rgba(255,255,255,0.12);
      transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
    }
    .cm-pl-card:hover {
      transform: translateY(-4px) scale(1.02);
      border-color: rgba(52, 211, 153, 0.7);
      box-shadow: 0 12px 28px rgba(0,0,0,0.5);
    }
  `;
  document.head.appendChild(style);

  // 创建悬浮按钮与弹窗
  const trigger = document.createElement('button');
  trigger.id = 'cm-pl-trigger';
  trigger.textContent = '🔥 热门歌单';
  document.body.appendChild(trigger);

  const modal = document.createElement('div');
  modal.id = 'cm-pl-modal';
  modal.innerHTML = `
    <div class="cm-pl-box">
      <div class="cm-pl-head">
        <h3>精选热门歌单</h3>
        <button class="cm-pl-close" id="cm-pl-close">×</button>
      </div>
      <div class="cm-pl-grid" id="cm-pl-grid"></div>
    </div>
  `;
  document.body.appendChild(modal);

  // 自动触发原页面搜索框
  const triggerSearch = (keyword) => {
    const input = document.querySelector('input[type="search"], input[placeholder*="搜"], input[type="text"]');
    if (input) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, keyword);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
      input.focus();
    }
    modal.style.display = 'none';
  };

  // 渲染 6 张裁切卡片
  const grid = document.getElementById('cm-pl-grid');
  PLAYLISTS.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'cm-pl-card';
    card.title = item.name;
    card.style.backgroundPosition = item.pos;
    card.onclick = () => triggerSearch(item.keyword);
    grid.appendChild(card);
  });

  trigger.onclick = () => { modal.style.display = 'flex'; };
  document.getElementById('cm-pl-close').onclick = () => { modal.style.display = 'none'; };
  modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };
})();
