/**
 * Generates real PNG Android UI screenshot Files in-browser using HTML5 Canvas
 * only when the user explicitly clicks "Load Sample Android Screens".
 */
export async function generateSampleAndroidScreenFiles(): Promise<{
  logo: File;
  screenshots: File[];
}> {
  const makePngFile = async (
    width: number,
    height: number,
    fileName: string,
    draw: (ctx: CanvasRenderingContext2D) => void
  ): Promise<File> => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    draw(ctx);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Blob failed'))), 'image/png')
    );
    return new File([blob], fileName, { type: 'image/png' });
  };

  const logo = await makePngFile(512, 512, 'focusledger-logo.png', (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(1, '#1D4ED8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(256, 256, 130, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(196, 210, 120, 26);
    ctx.fillRect(196, 262, 84, 26);
  });

  const drawStatusBar = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 1080, 2160);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 32px sans-serif';
    ctx.fillText('9:41', 64, 72);
    ctx.fillText('5G  100%', 850, 72);
  };

  const screen1 = await makePngFile(1080, 2160, '01-daily-balance.png', (ctx) => {
    drawStatusBar(ctx);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 54px sans-serif';
    ctx.fillText('Monthly Overview', 64, 190);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(64, 250, 952, 340);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 34px sans-serif';
    ctx.fillText('Net Cashflow Available', 112, 330);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 84px sans-serif';
    ctx.fillText('$4,280.50', 112, 445);
    ctx.fillStyle = '#38BDF8';
    ctx.font = '600 32px sans-serif';
    ctx.fillText('+14.2% saved vs last month', 112, 525);

    const bars = [220, 310, 270, 420, 360, 490, 440];
    bars.forEach((h, i) => {
      ctx.fillStyle = i === 5 ? '#2563EB' : '#334155';
      ctx.fillRect(96 + i * 128, 1280 - h, 82, h);
    });

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(64, 1380, 952, 180);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 36px sans-serif';
    ctx.fillText('Automated Savings Vault', 112, 1460);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '400 30px sans-serif';
    ctx.fillText('$850 transferred automatically', 112, 1515);
  });

  const screen2 = await makePngFile(1080, 2160, '02-smart-budgets.png', (ctx) => {
    drawStatusBar(ctx);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 54px sans-serif';
    ctx.fillText('Category Budgets', 64, 190);
    const items = [
      { label: 'Groceries & Dining', pct: 0.68, amt: '$410 / $600', color: '#2563EB' },
      { label: 'Transit & Fuel', pct: 0.42, amt: '$126 / $300', color: '#0EA5E9' },
      { label: 'Subscriptions', pct: 0.84, amt: '$84 / $100', color: '#F59E0B' },
      { label: 'Travel Fund', pct: 0.91, amt: '$1,820 / $2,000', color: '#10B981' },
    ];
    items.forEach((item, idx) => {
      const top = 280 + idx * 290;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(64, top, 952, 240);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 38px sans-serif';
      ctx.fillText(item.label, 108, top + 78);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 32px sans-serif';
      ctx.fillText(item.amt, 108, top + 132);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(108, top + 168, 864, 24);
      ctx.fillStyle = item.color;
      ctx.fillRect(108, top + 168, Math.round(864 * item.pct), 24);
    });
  });

  const screen3 = await makePngFile(1080, 2160, '03-receipt-scan.png', (ctx) => {
    drawStatusBar(ctx);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 54px sans-serif';
    ctx.fillText('Instant Receipt Scan', 64, 190);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(64, 270, 952, 860);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(160, 350, 760, 680);
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 42px sans-serif';
    ctx.fillText('FRESH MARKET CO.', 220, 440);
    ctx.font = '400 32px sans-serif';
    ctx.fillText('Organic Produce          $18.40', 220, 540);
    ctx.fillText('Sparkling Water          $6.20', 220, 605);
    ctx.fillText('Whole Grain Bread        $5.50', 220, 670);
    ctx.fillStyle = '#2563EB';
    ctx.font = '700 44px sans-serif';
    ctx.fillText('TOTAL EXTRACTED: $30.10', 220, 810);
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(64, 1240, 952, 130);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 38px sans-serif';
    ctx.fillText('Save to Groceries Budget', 300, 1318);
  });

  return { logo, screenshots: [screen1, screen2, screen3] };
}
