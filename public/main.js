async function createSpeech() {
  const text = document.getElementById('text').value;
  const voice = document.getElementById('voice').value;
  const speed = document.getElementById('speed').value;

  const status = document.getElementById('status');
  const audio = document.getElementById('audio');
  const downloadLink = document.getElementById('downloadLink');

  if (!text.trim()) {
    alert('Vui lòng nhập văn bản');
    return;
  }

  if (text.length > 5000) {
    alert('Văn bản tối đa 5.000 ký tự cho mỗi lần tạo âm thanh');
    return;
  }

  status.innerText = 'Đang tạo âm thanh...';
  audio.style.display = 'none';
  downloadLink.style.display = 'none';

  try {
    const response = await fetch('http://localhost:3000/tts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        voice,
        speed,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Có lỗi xảy ra');
    }

    status.innerText =
      'Tạo âm thanh thành công. Nếu chưa nghe được, chờ vài giây rồi bấm play.';

    audio.src = data.audioUrl;
    audio.style.display = 'block';

    downloadLink.href = data.audioUrl;
    downloadLink.style.display = 'inline-block';
    downloadLink.innerText = 'Tải file âm thanh MP3';
  } catch (error) {
    console.error(error);
    status.innerText = 'Lỗi: ' + error.message;
  }
}