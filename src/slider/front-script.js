class InfiniteSlider {
    constructor(container, options = {}) {
        this.container = container;
        this.track = container.querySelector('.off-slider__row');
        this.sliderId = container.getAttribute('slider-id');
        
        // Pobierz style z data-style
        const styleData = container.getAttribute('data-style');
        this.styleConfig = styleData ? JSON.parse(styleData) : {};
        
        // Pobierz wszystkie elementy slidera
        this.originalItems = Array.from(this.track.children);
        this.itemWidth = this.calculateItemWidth();
        
        this.currentOffset = 0;
        this.baseOffset = 0;
        this.isDragging = false;
        this.startX = 0;
        this.startOffset = 0;
        
        // Momentum properties
        this.isMomentumAnimating = false;
        this.velocity = 0;
        this.friction = 0.92;
        this.minVelocity = 0.5;
        
        // Auto-animation properties
        this.isAutoAnimating = false;
        this.autoDirection = 1;
        this.autoSpeed = options.autoSpeed || 50;
        this.autoVelocity = 0;
        this.shouldResumeAuto = false;
        
        // Auto-slideshow properties
        this.isSlideshow = false;
        this.slideshowInterval = options.slideshowInterval || 3000;
        this.slideshowTimer = null;
        this.slideshowProgressStart = 0;
        this.slideshowDirection = 1;
        this.shouldResumeSlideshow = false;
        
        // Velocity tracking
        this.lastPositions = [];
        this.maxHistoryLength = 5;
        
        // Opcje z WordPress
        this.options = {
            infinite: options.infinite || false,
            steps: options.steps || false,
            animating: options.animating || false,
            startPosition: options.startPosition || null
        };

        this.init();
        this.setupEventListeners();
        this.setupNavigationListeners();
        window.addEventListener('resize', () => this.handleResize());
    }

    calculateItemWidth() {
        if (this.originalItems.length === 0) return 200;
        
        // Sprawdź czy width jest ustawiona w styleConfig
        if (this.styleConfig.width) {
            if (this.styleConfig.width.includes('px')) {
                return parseInt(this.styleConfig.width);
            } else if (this.styleConfig.width.includes('vw')) {
                const vw = parseFloat(this.styleConfig.width);
                return (window.innerWidth * vw) / 100;
            } else if (this.styleConfig.width.includes('%')) {
                const percent = parseFloat(this.styleConfig.width);
                return (this.container.offsetWidth * percent) / 100;
            }
        }
        
        // Fallback - użyj szerokości pierwszego elementu
        return this.originalItems[0].offsetWidth || 200;
    }

    init() {
        this.containerWidth = this.container.offsetWidth;
        this.visibleItems = Math.ceil(this.containerWidth / this.itemWidth) + 8;
        
        // Klonuj elementy dla infinite scroll
        this.populateTrack();
        
        this.baseOffset = -this.itemWidth * 4;
        this.currentOffset = this.baseOffset;
        
        // Ustaw pozycję startową jeśli określona
        if (this.options.startPosition && this.options.startPosition.x) {
            this.currentOffset += this.options.startPosition.x;
        }
        
        // Rozpocznij auto-animację jeśli określona
        if (this.options.animating && this.options.animating.x) {
            const speed = Math.abs(this.options.animating.x) * 100;
            const direction = this.options.animating.x > 0 ? 1 : -1;
            this.startAutoAnimation(direction, speed);
        }
        
        this.updateTransform();
    }

    populateTrack() {
        // Zachowaj oryginalne elementy
        const originalElements = Array.from(this.track.children);
        this.track.innerHTML = '';
        
        // Dodaj klony dla infinite scroll
        for (let i = 0; i < this.visibleItems; i++) {
            const originalIndex = i % originalElements.length;
            const clonedElement = originalElements[originalIndex].cloneNode(true);
            clonedElement.setAttribute('data-sequence', originalIndex);
            this.track.appendChild(clonedElement);
        }
    }

    addItemAtPosition(itemIndex, direction) {
        const originalElement = this.originalItems[itemIndex];
        const clonedElement = originalElement.cloneNode(true);
        clonedElement.setAttribute('data-sequence', itemIndex);

        if (direction === 'right') {
            this.track.appendChild(clonedElement);
        } else {
            this.track.insertBefore(clonedElement, this.track.firstChild);
        }
    }

    removeItem(direction) {
        if (direction === 'right' && this.track.lastElementChild) {
            this.track.removeChild(this.track.lastElementChild);
        } else if (direction === 'left' && this.track.firstElementChild) {
            this.track.removeChild(this.track.firstElementChild);
        }
    }

    setupNavigationListeners() {
        // Znajdź wszystkie elementy nawigacji dla tego slidera
        const navElements = document.querySelectorAll(`[for-slider="${this.sliderId}"]`);
        
        navElements.forEach(navElement => {
            navElement.addEventListener('click', (e) => {
                e.preventDefault();
                
                if (navElement.classList.contains('off-slider__navigation--next')) {
                    this.moveRightSmooth();
                } else if (navElement.classList.contains('off-slider__navigation--prev')) {
                    this.moveLeftSmooth();
                }
            });
            
            // Dodaj cursor pointer
            navElement.style.cursor = 'pointer';
        });
    }

    // BUTTON MOMENTUM METHODS
    moveLeftSmooth(fromSlideshow = false) {
        if (this.isSlideshow && !fromSlideshow) {
            this.pauseSlideshow();
        }
        
        this.stopAutoAnimation();
        this.stopMomentum();
        
        const requiredVelocity = 0.8;
        this.startMomentumFromButton(requiredVelocity);
    }

    moveRightSmooth(fromSlideshow = false) {
        if (this.isSlideshow && !fromSlideshow) {
            this.pauseSlideshow();
        }
        
        this.stopAutoAnimation();
        this.stopMomentum();
        
        const requiredVelocity = -0.8;
        this.startMomentumFromButton(requiredVelocity);
    }

    startMomentumFromButton(velocity) {
        this.startMomentum(velocity);
    }

    // AUTO-SLIDESHOW METHODS
    startSlideshow(direction = 1, interval = 3000) {
        this.stopAllAnimations();
        
        this.isSlideshow = true;
        this.slideshowDirection = direction;
        this.slideshowInterval = interval;
        this.shouldResumeSlideshow = true;
        
        this.startSlideshowCycle();
    }

    stopSlideshow() {
        this.isSlideshow = false;
        this.shouldResumeSlideshow = false;
        
        if (this.slideshowTimer) {
            clearTimeout(this.slideshowTimer);
            this.slideshowTimer = null;
        }
    }

    pauseSlideshow() {
        this.isSlideshow = false;
        this.shouldResumeSlideshow = true;
        
        if (this.slideshowTimer) {
            clearTimeout(this.slideshowTimer);
            this.slideshowTimer = null;
        }
    }

    resumeSlideshow() {
        if (this.shouldResumeSlideshow && !this.isSlideshow) {
            this.isSlideshow = true;
            this.startSlideshowCycle();
        }
    }

    startSlideshowCycle() {
        if (!this.isSlideshow) return;
        
        this.slideshowProgressStart = Date.now();
        
        this.slideshowTimer = setTimeout(() => {
            if (!this.isSlideshow) return;
            
            if (this.slideshowDirection > 0) {
                this.moveRightSmooth(true);
            } else {
                this.moveLeftSmooth(true);
            }
            
            setTimeout(() => {
                if (this.isSlideshow) {
                    this.startSlideshowCycle();
                }
            }, 300);
            
        }, this.slideshowInterval);
    }

    setSlideshowInterval(interval) {
        this.slideshowInterval = interval;
        
        if (this.isSlideshow) {
            if (this.slideshowTimer) {
                clearTimeout(this.slideshowTimer);
            }
            this.startSlideshowCycle();
        }
    }

    // AUTO-ANIMATION METHODS
    startAutoAnimation(direction = 1, speed = 50) {
        this.stopAllAnimations();
        
        this.autoDirection = direction;
        this.autoSpeed = speed;
        this.autoVelocity = (speed / 60) * direction;
        this.isAutoAnimating = true;
        this.shouldResumeAuto = true;
        
        this.track.style.transition = 'none';
        this.animateAuto();
    }

    stopAutoAnimation() {
        this.isAutoAnimating = false;
        this.shouldResumeAuto = false;
    }

    pauseAutoAnimation() {
        this.isAutoAnimating = false;
    }

    resumeAutoAnimation() {
        if (this.shouldResumeAuto && !this.isAutoAnimating) {
            this.isAutoAnimating = true;
            this.track.style.transition = 'none';
            this.animateAuto();
        }
    }

    setAutoSpeed(speed) {
        this.autoSpeed = speed;
        this.autoVelocity = (speed / 60) * this.autoDirection;
    }

    animateAuto() {
        if (!this.isAutoAnimating) return;
        
        this.currentOffset += this.autoVelocity;
        this.checkAndAddElements();
        this.updateTransform();
        
        requestAnimationFrame(() => this.animateAuto());
    }

    stopAllAnimations() {
        this.stopMomentum();
        this.stopAutoAnimation();
    }

    updateTransform() {
        this.track.style.transform = `translateX(${this.currentOffset}px)`;
    }

    handleResize() {
        const newWidth = this.container.offsetWidth;
        if (newWidth !== this.containerWidth) {
            this.containerWidth = newWidth;
            this.itemWidth = this.calculateItemWidth();
            this.visibleItems = Math.ceil(this.containerWidth / this.itemWidth) + 8;
            this.init();
        }
    }

    addPositionToHistory(x, timestamp) {
        this.lastPositions.push({ x, timestamp });
        
        const cutoff = timestamp - 100;
        this.lastPositions = this.lastPositions.filter(pos => pos.timestamp > cutoff);
        
        if (this.lastPositions.length > this.maxHistoryLength) {
            this.lastPositions = this.lastPositions.slice(-this.maxHistoryLength);
        }
    }

    calculateVelocity() {
        if (this.lastPositions.length < 2) return 0;
        
        const oldest = this.lastPositions[0];
        const newest = this.lastPositions[this.lastPositions.length - 1];
        
        const deltaX = newest.x - oldest.x;
        const deltaTime = newest.timestamp - oldest.timestamp;
        
        if (deltaTime === 0) return 0;
        return deltaX / deltaTime;
    }

    setupEventListeners() {
        // Mouse events
        this.track.addEventListener('mousedown', (e) => {
            if (this.isSlideshow) {
                this.pauseSlideshow();
            }
            this.startDrag(e);
        });
        
        document.addEventListener('mousemove', (e) => this.drag(e));
        document.addEventListener('mouseup', () => {
            this.endDrag();
            setTimeout(() => this.resumeSlideshow(), 100);
        });
        
        this.track.addEventListener('dragstart', (e) => e.preventDefault());

        // Touch events
        this.track.addEventListener('touchstart', (e) => {
            if (this.isMomentumAnimating || this.isAutoAnimating) {
                if (this.isAutoAnimating) {
                    this.pauseAutoAnimation();
                }
                this.stopMomentum();
                e.preventDefault();
            }
            
            if (this.isSlideshow) {
                this.pauseSlideshow();
            }
            
            this.startDrag(e.touches[0]);
            e.preventDefault();
        }, { passive: false });

        this.track.addEventListener('touchmove', (e) => {
            if (this.isDragging) {
                this.drag(e.touches[0]);
                e.preventDefault();
            }
        }, { passive: false });

        this.track.addEventListener('touchend', (e) => {
            this.endDrag();
            setTimeout(() => this.resumeSlideshow(), 100);
            e.preventDefault();
        }, { passive: false });
    }

    startDrag(e) {
        if (this.isAutoAnimating) {
            this.pauseAutoAnimation();
        }
        this.stopMomentum();
        
        this.isDragging = true;
        this.startX = e.clientX;
        this.startOffset = this.currentOffset;
        this.track.style.cursor = 'grabbing';
        
        this.lastPositions = [];
        const now = Date.now();
        this.addPositionToHistory(e.clientX, now);
    }

    drag(e) {
        if (!this.isDragging) return;
        
        const deltaX = e.clientX - this.startX;
        this.currentOffset = this.startOffset + deltaX;
        
        const now = Date.now();
        this.addPositionToHistory(e.clientX, now);
        
        this.checkAndAddElements();
        this.updateTransform();
    }

    checkAndAddElements() {
        if (this.currentOffset > -this.itemWidth * 2) {
            const firstItemIndex = parseInt(this.track.firstElementChild.getAttribute('data-sequence'));
            const prevItemIndex = (firstItemIndex - 1 + this.originalItems.length) % this.originalItems.length;
            this.addItemAtPosition(prevItemIndex, 'left');
            
            this.currentOffset -= this.itemWidth;
            this.startOffset -= this.itemWidth;
            this.baseOffset -= this.itemWidth;
            
            if (this.track.children.length > this.visibleItems) {
                this.removeItem('right');
            }
        }
        
        const rightThreshold = -this.itemWidth * (this.visibleItems - 6);
        if (this.currentOffset < rightThreshold) {
            const lastItemIndex = parseInt(this.track.lastElementChild.getAttribute('data-sequence'));
            const nextItemIndex = (lastItemIndex + 1) % this.originalItems.length;
            this.addItemAtPosition(nextItemIndex, 'right');
            
            if (this.track.children.length > this.visibleItems) {
                this.removeItem('left');
                this.currentOffset += this.itemWidth;
                this.startOffset += this.itemWidth;
                this.baseOffset += this.itemWidth;
            }
        }
    }

    endDrag() {
        if (!this.isDragging) return;
        this.isDragging = false;
        this.track.style.cursor = 'grab';
        
        const velocity = this.calculateVelocity();
        this.startMomentum(velocity);
    }

    startMomentum(initialVelocity) {
        if (isNaN(initialVelocity) || !isFinite(initialVelocity)) {
            this.snapToPosition();
            return;
        }
        
        const velocityStrength = Math.abs(initialVelocity);
        const direction = initialVelocity > 0 ? 1 : -1;
        
        let elementsToMove = 0;
        if (velocityStrength > 2.0) {
            elementsToMove = 4;
        } else if (velocityStrength > 1.5) {
            elementsToMove = 3;
        } else if (velocityStrength > 1.0) {
            elementsToMove = 2;
        } else if (velocityStrength > 0.3) {
            elementsToMove = 1;
        }
        
        const currentElementOffset = this.currentOffset - this.baseOffset;
        const currentElementsMoved = Math.round(currentElementOffset / this.itemWidth);
        
        let targetElementsMoved;
        if (elementsToMove === 0) {
            targetElementsMoved = currentElementsMoved;
        } else {
            targetElementsMoved = currentElementsMoved + (elementsToMove * direction);
        }
        
        const targetOffset = this.baseOffset + (targetElementsMoved * this.itemWidth);
        const distanceToTarget = targetOffset - this.currentOffset;
        
        if (Math.abs(distanceToTarget) < 5) {
            this.snapToPosition();
            return;
        }
        
        this.velocity = distanceToTarget * (1 - this.friction);
        this.isMomentumAnimating = true;
        this.track.style.transition = 'none';
        
        this.animateMomentum();
    }

    animateMomentum() {
        if (!this.isMomentumAnimating) return;
        
        this.currentOffset += this.velocity;
        this.checkAndAddElements();
        this.updateTransform();
        
        this.velocity *= this.friction;
        
        if (Math.abs(this.velocity) < this.minVelocity) {
            this.stopMomentum();
            this.finalizePosition();
            return;
        }
        
        requestAnimationFrame(() => this.animateMomentum());
    }

    finalizePosition() {
        const totalMove = this.currentOffset - this.baseOffset;
        const elementsMoved = Math.round(totalMove / this.itemWidth);
        this.baseOffset += elementsMoved * this.itemWidth;
        this.currentOffset = this.baseOffset;
        
        this.updateTransform();
        
        setTimeout(() => {
            this.resumeAutoAnimation();
            this.resumeSlideshow();
        }, 100);
    }

    snapToPosition() {
        const totalMove = this.currentOffset - this.baseOffset;
        const elementsMoved = Math.round(totalMove / this.itemWidth);
        
        this.baseOffset += elementsMoved * this.itemWidth;
        this.currentOffset = this.baseOffset;
        
        this.track.style.transition = 'transform 0.3s ease-out';
        this.updateTransform();
        
        setTimeout(() => {
            this.track.style.transition = 'none';
            this.resumeAutoAnimation();
            this.resumeSlideshow();
        }, 300);
    }

    stopMomentum() {
        this.isMomentumAnimating = false;
        this.velocity = 0;
    }

    // PUBLIC API METHODS
    nextSlide() {
        this.moveRightSmooth();
    }

    prevSlide() {
        this.moveLeftSmooth();
    }

    startAutoSlideshow(direction = 1, interval = 3000) {
        this.startSlideshow(direction, interval);
    }

    stopAutoSlideshow() {
        this.stopSlideshow();
    }

    startContinuousAnimation(direction = 1, speed = 50) {
        this.startAutoAnimation(direction, speed);
    }

    stopContinuousAnimation() {
        this.stopAutoAnimation();
    }
}

// Inicjalizacja wszystkich sliderów na stronie
document.addEventListener('DOMContentLoaded', () => {
    const sliders = document.querySelectorAll('.off-slider');
    
    sliders.forEach((slider, i) => {
        const sliderId = slider.getAttribute('slider-id');
        if (!sliderId) return;

        let options = {};
        
        // Sprawdź opcje z klas CSS
        if (slider.classList.contains('off-slider--infinite-loop')) {
            options.infinite = true;
        }
        
        if (slider.classList.contains('off-slider--moving-by-steps')) {
            options.steps = true;
        }
        
        if (slider.classList.contains('off-slider--animating')) {
            options.animating = { x: i % 2 == 0 ? 0.5 : -0.5 };
            options.startPosition = i % 2 == 0 ? { x: -400 } : undefined;
        }

        // Pobierz konfigurację z data-config (nowe opcje z panelu WordPress)
        const configData = slider.getAttribute('data-config');
        let config = {};
        if (configData) {
            try {
                config = JSON.parse(configData);
            } catch (e) {
                console.warn('Invalid slider config JSON:', configData);
            }
        }

        // Utwórz instancję slidera
        const sliderInstance = new InfiniteSlider(slider, options);
        
        // Dodaj do globalnego obiektu dla dostępu z zewnątrz
        if (!window.offSliders) {
            window.offSliders = {};
        }
        window.offSliders[sliderId] = sliderInstance;

        // Auto-start funkcji na podstawie konfiguracji
        setTimeout(() => {
            if (config.autoSlideshow && config.autoSlideshow.enabled) {
                console.log(`🎭 Auto-starting slideshow for ${sliderId}:`, config.autoSlideshow);
                sliderInstance.startSlideshow(
                    config.autoSlideshow.direction, 
                    config.autoSlideshow.interval
                );
            } else if (config.autoAnimation && config.autoAnimation.enabled) {
                console.log(`🎬 Auto-starting animation for ${sliderId}:`, config.autoAnimation);
                sliderInstance.startAutoAnimation(
                    config.autoAnimation.direction, 
                    config.autoAnimation.speed
                );
            }
        }, 500); // Małe opóźnienie żeby slider się w pełni zainicjalizował
    });
});

// API dla zewnętrznych skryptów
window.OffSliderAPI = {
    getSlider: (sliderId) => {
        return window.offSliders ? window.offSliders[sliderId] : null;
    },
    
    getAllSliders: () => {
        return window.offSliders || {};
    }
};