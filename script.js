document.addEventListener('DOMContentLoaded', () => {
    const urlInput = document.getElementById('url-input');
    const loadBtn = document.getElementById('load-btn');
    const canvas = document.getElementById('main-canvas');
    const ctx = canvas.getContext('2d');
    const resetBtn = document.getElementById('reset-btn');
    const sizeSlider = document.getElementById('size-slider');
    
    // 로딩바 엘리먼트 가져오기
    const loadingBar = document.getElementById('loading-bar');

    let isDragging = false;
    let lastX = 0;
    let lastY = 0;

    let stretchRadius = parseInt(sizeSlider.value, 10);
    sizeSlider.addEventListener('input', (e) => {
        stretchRadius = parseInt(e.target.value, 10);
    });

    let originalImageData = null;
    let sourceImage = new Image();
    sourceImage.crossOrigin = "anonymous";

    // 1. 이미지 로드 기능
    loadBtn.addEventListener('click', () => {
        let url = urlInput.value.trim();
        if (!url) return;

        if (!/^https?:\/\//i.test(url)) {
            url = 'https://' + url;
        }

        // 로딩바 표시 및 애니메이션 작동 시작
        loadingBar.style.opacity = '1';
        loadingBar.classList.add('active');

        const cleanUrl = url.replace(/^https?:\/\//, '');
        sourceImage.src = `https://image.thum.io/get/width/1280/crop/800/https://${cleanUrl}`;
    });

    // 외부 이미지가 완전히 다운로드 완료되었을 때 실행되는 이벤트
    sourceImage.onload = () => {
        canvas.width = sourceImage.width;
        canvas.height = sourceImage.height;
        ctx.drawImage(sourceImage, 0, 0);
        originalImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

        // 로딩 완료 후 로딩바 숨기기
        loadingBar.style.opacity = '0';
        setTimeout(() => {
            loadingBar.classList.remove('active');
        }, 300); // 페이드아웃 트랜지션 완료 후 클래스 제거
    };

    // 만약 이미지 로드 도중 에러가 나더라도 로딩바가 멈추도록 예외 처리
    sourceImage.onerror = () => {
        loadingBar.style.opacity = '0';
        loadingBar.classList.remove('active');
    };

    urlInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') loadBtn.click();
    });

    // 2. 좌표 연산 함수
    function getEventPos(e) {
        const rect = canvas.getBoundingClientRect();
        let clientX, clientY;

        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }

        return {
            x: (clientX - rect.left) * (canvas.width / rect.width),
            y: (clientY - rect.top) * (canvas.height / rect.height)
        };
    }

    function onStart(e) {
        if (!originalImageData) return;
        isDragging = true;
        const pos = getEventPos(e);
        lastX = pos.x;
        lastY = pos.y;
    }

    function onMove(e) {
        if (!isDragging) return;
        if (e.cancelable) e.preventDefault();

        const pos = getEventPos(e);
        liquify(pos.x, pos.y, pos.x - lastX, pos.y - lastY);
        
        lastX = pos.x;
        lastY = pos.y;
    }

    function onEnd() {
        isDragging = false;
    }

    canvas.addEventListener('mousedown', onStart);
    canvas.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);

    canvas.addEventListener('touchstart', onStart, { passive: false });
    canvas.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);

    // 3. 픽셀 실시간 왜곡 연산
    function liquify(currentX, currentY, dx, dy) {
        if (dx === 0 && dy === 0) return;

        const radius = stretchRadius;
        const currentImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const sourcePixels = new Uint32Array(currentImageData.data.buffer);
        
        const nextImageData = ctx.createImageData(canvas.width, canvas.height);
        const targetPixels = new Uint32Array(nextImageData.data.buffer);
        targetPixels.set(sourcePixels);

        const width = canvas.width;
        const height = canvas.height;

        const startX = Math.max(0, Math.floor(currentX - radius));
        const endX = Math.min(width, Math.ceil(currentX + radius));
        const startY = Math.max(0, Math.floor(currentY - radius));
        const endY = Math.min(height, Math.ceil(currentY + radius));

        for (let y = startY; y < endY; y++) {
            for (let x = startX; x < endX; x++) {
                const diffX = x - currentX;
                const diffY = y - currentY;
                const distanceSq = diffX * diffX + diffY * diffY;

                if (distanceSq < radius * radius) {
                    const distance = Math.sqrt(distanceSq);
                    const strength = (radius - distance) / radius;
                    const warpFactor = strength * strength;

                    const srcX = Math.min(width - 1, Math.max(0, Math.round(x - dx * warpFactor)));
                    const srcY = Math.min(height - 1, Math.max(0, Math.round(y - dy * warpFactor)));

                    targetPixels[y * width + x] = sourcePixels[srcY * width + srcX];
                }
            }
        }
        ctx.putImageData(nextImageData, 0, 0);
    }

    // 4. 리셋 초기화
    resetBtn.addEventListener('click', () => {
        if (originalImageData) {
            ctx.putImageData(originalImageData, 0, 0);
        }
    });
});