const audio = document.getElementById('preview');
const playButton = document.querySelector('.play-button');
const canvas = document.getElementById('waveform');
const cover = document.getElementById('cover');
const displayArea = document.getElementById('saturn-display-link');
const ctx = canvas.getContext('2d');
const displayAreaCoords = [440, 1285, 1745, 1730];

let waveform = [];
let progress = 0;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * ratio);
  canvas.height = Math.round(rect.height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  drawWaveform();
}

function resizeImageMap() {
  if (!cover.naturalWidth) return;
  const scale = cover.clientWidth / cover.naturalWidth;
  displayArea.coords = displayAreaCoords.map(value => Math.round(value * scale)).join(',');
}

function drawWaveform() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  ctx.clearRect(0, 0, width, height);

  if (!waveform.length) {
    const count = 90;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < count; i += 1) {
      const x = (i / (count - 1)) * width;
      const h = 8 + ((i * 17) % 31);
      ctx.fillRect(x, (height - h) / 2, 1.5, h);
    }
  } else {
    const barWidth = width / waveform.length;
    for (let i = 0; i < waveform.length; i += 1) {
      const h = Math.max(3, waveform[i] * (height * 0.82));
      ctx.fillStyle = i / waveform.length <= progress
        ? '#ffffff'
        : 'rgba(255,255,255,0.36)';
      ctx.fillRect(i * barWidth, (height - h) / 2, Math.max(1, barWidth * 0.55), h);
    }
  }

  const x = progress * width;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, 2);
  ctx.lineTo(x, height - 2);
  ctx.stroke();
}

async function buildWaveform() {
  try {
    const response = await fetch(audio.currentSrc || '01. inertia.mp3');
    const data = await response.arrayBuffer();
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const audioContext = new AudioContext();
    const buffer = await audioContext.decodeAudioData(data);
    const channel = buffer.getChannelData(0);
    const barCount = 120;
    const blockSize = Math.floor(channel.length / barCount);

    waveform = Array.from({ length: barCount }, (_, i) => {
      let sum = 0;
      const start = i * blockSize;
      for (let j = 0; j < blockSize; j += 1) {
        sum += Math.abs(channel[start + j] || 0);
      }
      return sum / blockSize;
    });

    const peak = Math.max(...waveform, 0.01);
    waveform = waveform.map(value => value / peak);
    await audioContext.close();
    drawWaveform();
  } catch (error) {
    console.warn('Could not decode the audio waveform:', error);
  }
}

async function togglePlayback() {
  if (audio.paused) {
    try {
      await audio.play();
    } catch (error) {
      console.warn('Playback could not start:', error);
    }
  } else {
    audio.pause();
  }
}

playButton.addEventListener('click', togglePlayback);

audio.addEventListener('play', () => {
  playButton.classList.add('is-playing');
  playButton.setAttribute('aria-label', 'Pause preview');
});

audio.addEventListener('pause', () => {
  playButton.classList.remove('is-playing');
  playButton.setAttribute('aria-label', 'Play preview');
});

audio.addEventListener('ended', () => {
  progress = 0;
  drawWaveform();
});

audio.addEventListener('timeupdate', () => {
  progress = audio.duration ? audio.currentTime / audio.duration : 0;
  canvas.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
  drawWaveform();
});

canvas.addEventListener('click', event => {
  if (!audio.duration) return;
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  audio.currentTime = ratio * audio.duration;
  progress = ratio;
  drawWaveform();
});

canvas.addEventListener('keydown', event => {
  if (!audio.duration) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  const delta = event.key === 'ArrowLeft' ? -5 : 5;
  audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + delta));
});

cover.addEventListener('load', resizeImageMap);
window.addEventListener('resize', () => {
  resizeCanvas();
  resizeImageMap();
});
if (cover.complete) resizeImageMap();
resizeCanvas();
buildWaveform();
