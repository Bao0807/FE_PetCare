import { toast } from 'sonner';
import type { OrderRecord } from '@common/types';
import { formatDateVi } from './formatDate';

type Visit = OrderRecord['bookings'][number];

async function loadImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

export async function downloadBookingTicket(id: string, visit: Visit, orderCode: string) {
  try {
    const svg = document.getElementById(id);
    if (!(svg instanceof SVGSVGElement)) throw new Error('QR missing');
    // Render a whole number of pixels per QR module and keep a white quiet zone.
    const modules = svg.viewBox.baseVal.width;
    const size = Math.floor(364 / modules) * modules;
    const copy = svg.cloneNode(true) as SVGSVGElement;
    copy.setAttribute('width', String(size));
    copy.setAttribute('height', String(size));
    const [code, logo] = await Promise.all([
      loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy))),
      loadImage('/icon-192.png').catch(() => null),
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    const ctx = canvas.getContext('2d')!;
    function wrap(value: string, font: string) {
      ctx.font = font;
      const lines: string[] = [];
      let line = '';
      for (const word of value.split(/\s+/)) {
        if (line && ctx.measureText(line + ' ' + word).width > 606) {
          lines.push(line);
          line = '';
        }
        line = line ? line + ' ' + word : word;
      }
      return [...lines, line];
    }
    const name = wrap(visit.serviceName + ' · ' + visit.petName, 'bold 32px Arial');
    const branch = wrap(visit.branchName, '26px Arial');
    const qrTop = 286 + name.length * 41 + branch.length * 34;
    canvas.height = qrTop + 520;
    const navy = '#162e48';
    const teal = '#08796f';
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = teal;
    ctx.fillRect(0, 0, 720, 11);
    if (logo) ctx.drawImage(logo, 36, 26, 94, 94);
    ctx.fillStyle = navy;
    ctx.font = 'bold 32px Arial';
    ctx.fillText('Beokie PetCare', logo ? 140 : 48, 84);
    ctx.textAlign = 'right';
    ctx.fillStyle = teal;
    ctx.font = 'bold 23px Arial';
    ctx.fillText('VÉ HẸN', 670, 82);
    ctx.fillStyle = '#e6f6f1';
    ctx.fillRect(0, 138, 720, qrTop - 138);
    ctx.textAlign = 'center';
    ctx.fillStyle = teal;
    ctx.font = 'bold 35px Arial';
    ctx.fillText(formatDateVi(visit.bookingDate) + '    ·    ' + visit.startTime + ' – ' + visit.endTime, 360, 202, 625);
    ctx.fillStyle = navy;
    ctx.font = 'bold 32px Arial';
    name.forEach((line, i) => ctx.fillText(line, 360, 264 + i * 41, 625));
    ctx.fillStyle = '#425d70';
    ctx.font = '26px Arial';
    branch.forEach((line, i) => ctx.fillText(line, 360, 275 + name.length * 41 + i * 34, 625));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(code, Math.floor((720 - size) / 2), qrTop + 42);
    ctx.fillStyle = navy;
    ctx.font = 'bold 26px Arial';
    ctx.fillText('#' + orderCode, 360, qrTop + 441, 620);
    ctx.font = '23px Arial';
    ctx.fillStyle = '#425d70';
    ctx.fillText('Xuất trình mã QR khi đến quầy tiếp nhận', 360, qrTop + 482);
    const link = document.createElement('a');
    link.download = `beokie-ve-hen-${orderCode}-${visit.bookingId.slice(0, 8)}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    toast.success('Đã tạo vé hẹn PNG.');
  } catch {
    toast.error('Chưa thể lưu vé. Vui lòng thử lại hoặc mở mã QR tại quầy.');
  }
}
