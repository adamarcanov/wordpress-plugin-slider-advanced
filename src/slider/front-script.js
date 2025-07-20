class InfiniteSlider {
    constructor(container, options = {}) {
        this.container = container;
        this.track = container.querySelector('.arcanov-slider__row');
        this.sliderId = container.getAttribute('slider-id');
        
        // Get styles and config
        const styleData = container.getAttribute('data-style');
        this.styleConfig = styleData ? JSON.parse(styleData) : {};
        
        const configData = container.getAttribute('data-config');
        let config = {};
        if (configData) {
            try {
                config = JSON.parse(configData);
            } catch (e) {
                console.warn('Invalid slider config JSON:', configData);
            }
        }
        
        // Get all slider elements
        this.originalItems = Array.from(this.track.children);
        
        // NOWY PROSTY MODEL:
        this.itemWidths = [];           // [150, 300, 120, 450] - szerokość każdego elementu
        this.elementPositions = [];     // [0, 150, 450, 570, 1020] - gdzie zaczyna się każdy element
        this.totalContentWidth = 0;    // 1020 - całkowita szerokość
        this.currentPosition = 0;      // gdzie jesteśmy (w pikselach od początku)
        
        // Oblicz wymiary
        this.calculateDimensions();
        
        this.containerWidth = this.container.offsetWidth;
        
        // Drag properties
        this.isDragging = false;
        this.dragStartX = 0;
        this.dragStartPosition = 0;
        this.dragDirection = null;
        this.isDirectionSet = false;
        this.dragDirectionThreshold = 5;
        
        // Momentum properties
        this.isMomentumAnimating = false;
        this.velocity = 0;
        this.friction = 0.92;
        this.minVelocity = 0.5;
        
        // Velocity tracking
        this.lastPositions = [];
        this.maxHistoryLength = 5;
        
        // Auto-animation properties
        this.isAutoAnimating = false;
        this.autoDirection = 1;
        this.autoSpeed = 50;
        this.autoVelocity = 0;
        this.shouldResumeAuto = false;
        
        // Auto-slideshow properties
        this.isSlideshow = false;
        this.slideshowInterval = 3000;
        this.slideshowTimer = null;
        this.slideshowDirection = 1;
        this.shouldResumeSlideshow = false;
        
        // Wheel scroll properties
        this.isWheelScrolling = false;
        this.wheelAccumulator = 0;
        this.wheelThreshold = 50;
        this.wheelTimeout = null;
        this.wheelDebounceTime = 150;
        
        // Hover/active properties
        this.isHovered = false;
        
        // Resize properties
        this.resizeTimeout = null;
        this.resizeDebounceTime = 1000;
        this.isResizing = false;
        
        this.options = {
            infinite: config.isInfiniteLoop !== false,
            direction: options.direction || 'horizontal',
            enableWheelScroll: config.enableWheelScroll !== false
        };

        // Boundaries dla non-infinite
        this.minPosition = 0;
        this.maxPosition = Math.max(0, this.totalContentWidth - this.containerWidth);

        this.init();
        this.setupEventListeners();
        this.setupNavigationListeners();
        this.setupKeyboardListeners();
        this.setupWheelListeners();
        window.addEventListener('resize', () => this.handleResizeDebounced());
    }

    // NOWA PROSTA FUNKCJA: Oblicz wszystkie wymiary
    calculateDimensions() {
        this.itemWidths = [];
        this.elementPositions = [0]; // Zaczyna się od 0
        this.totalContentWidth = 0;
        
        this.originalItems.forEach((item, index) => {
            const width = this.measureElementWidth(item);
            this.itemWidths.push(width);
            this.totalContentWidth += width;
            // Dodaj pozycję następnego elementu
            this.elementPositions.push(this.totalContentWidth);
        });
        
        console.log(`📐 Slider ${this.sliderId}:`, {
            itemWidths: this.itemWidths,
            elementPositions: this.elementPositions,
            totalContentWidth: this.totalContentWidth
        });
    }

    // Zmierz szerokość elementu
    measureElementWidth(element) {
        // Sprawdź czy jest zdefiniowana w styleConfig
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
        
        // Zmierz naturalną szerokość
        const width = element.offsetWidth || element.getBoundingClientRect().width || 200;
        return Math.round(width);
    }

    // PROSTA FUNKCJA: Znajdź element w pozycji
    getElementAtPosition(position) {
        for (let i = 0; i < this.elementPositions.length - 1; i++) {
            if (position >= this.elementPositions[i] && position < this.elementPositions[i + 1]) {
                return i;
            }
        }
        return Math.max(0, this.originalItems.length - 1);
    }

    // PROSTA FUNKCJA: Znajdź najbliższy element
    getNearestElement(position) {
        let nearestIndex = 0;
        let smallestDistance = Infinity;
        
        for (let i = 0; i < this.originalItems.length; i++) {
            const elementPosition = this.elementPositions[i];
            const distance = Math.abs(position - elementPosition);
            
            if (distance < smallestDistance) {
                smallestDistance = distance;
                nearestIndex = i;
            }
        }
        
        return nearestIndex;
    }

    // PROSTA FUNKCJA: Clamp pozycji do granic
    clampPosition(position) {
        if (this.options.infinite) {
            return position; // Infinite może być wszędzie
        }
        return Math.max(this.minPosition, Math.min(this.maxPosition, position));
    }

    // PROSTA FUNKCJA: Ustaw pozycję i update DOM
    setPosition(position) {
        this.currentPosition = this.clampPosition(position);
        this.updateTransform();
    }

    // PROSTA FUNKCJA: Update transform
    updateTransform() {
        this.track.style.transform = `translateX(-${this.currentPosition}px)`;
    }

    // PROSTA FUNKCJA: Snap do elementu
    snapToElement(elementIndex, animated = true) {
        const targetPosition = this.elementPositions[elementIndex] || 0;
        
        if (animated) {
            this.track.style.transition = 'transform 0.3s ease-out';
            this.setPosition(targetPosition);
            
            setTimeout(() => {
                this.track.style.transition = 'none';
            }, 300);
        } else {
            this.setPosition(targetPosition);
        }
        
        console.log(`📍 Snap do elementu ${elementIndex} (pozycja: ${targetPosition}px)`);
    }

    init() {
        this.containerWidth = this.container.offsetWidth;
        
        // Dla non-infinite, zaktualizuj boundaries
        if (!this.options.infinite) {
            this.maxPosition = Math.max(0, this.totalContentWidth - this.containerWidth);
        }
        
        // Start na początku
        this.setPosition(0);
        
        console.log(`✅ Slider ${this.sliderId} zainicjalizowany`);
    }

    // EVENT LISTENERS - uproszczone
    setupEventListeners() {
        // Mouse events
        this.track.addEventListener('mousedown', (e) => this.startDrag(e));
        document.addEventListener('mousemove', (e) => this.drag(e));
        document.addEventListener('mouseup', () => this.endDrag());
        this.track.addEventListener('dragstart', (e) => e.preventDefault());

        // Touch events
        this.track.addEventListener('touchstart', (e) => this.startDrag(e.touches[0]), { passive: false });
        this.track.addEventListener('touchmove', (e) => {
            if (this.isDragging && this.drag(e.touches[0])) {
                e.preventDefault();
            }
        }, { passive: false });
        this.track.addEventListener('touchend', () => this.endDrag(), { passive: false });
    }

    // DRAG - uproszczone
    startDrag(e) {
        this.stopAllAnimations();
        
        this.isDragging = true;
        this.dragStartX = e.clientX;
        this.dragStartPosition = this.currentPosition;
        this.track.style.cursor = 'grabbing';
        
        this.dragDirection = null;
        this.isDirectionSet = false;
        
        // Reset velocity tracking
        this.lastPositions = [];
        this.addPositionToHistory(e.clientX, Date.now());
        
        console.log(`🖱️ Start drag na pozycji ${this.currentPosition}px`);
    }

    drag(e) {
        if (!this.isDragging) return false;
        
        const deltaX = e.clientX - this.dragStartX;
        const deltaY = e.clientY - (this.dragStartY || e.clientY);
        
        // Sprawdź kierunek tylko raz
        if (!this.isDirectionSet) {
            const absX = Math.abs(deltaX);
            const absY = Math.abs(deltaY);
            
            if (absX < this.dragDirectionThreshold && absY < this.dragDirectionThreshold) {
                return false;
            }
            
            this.dragDirection = absX > absY ? 'horizontal' : 'vertical';
            this.isDirectionSet = true;
            
            // Sprawdź czy kierunek jest prawidłowy
            if (this.options.direction === 'horizontal' && this.dragDirection !== 'horizontal') {
                return false;
            }
        }
        
        if (this.dragDirection !== 'horizontal') {
            return false;
        }
        
        // Oblicz nową pozycję
        const newPosition = this.dragStartPosition - deltaX; // Minus bo przesuwamy content w przeciwną stronę
        this.setPosition(newPosition);
        
        // Track velocity
        this.addPositionToHistory(e.clientX, Date.now());
        
        return true;
    }

    endDrag() {
        if (!this.isDragging) return;
        
        console.log(`🛑 End drag: ${this.dragStartPosition}px → ${this.currentPosition}px`);
        
        this.isDragging = false;
        this.track.style.cursor = 'grab';
        this.dragDirection = null;
        this.isDirectionSet = false;
        
        const dragDistance = Math.abs(this.currentPosition - this.dragStartPosition);
        
        if (dragDistance < 10) {
            // Minimalny ruch - snap do najbliższego elementu
            const nearestElement = this.getNearestElement(this.currentPosition);
            this.snapToElement(nearestElement);
            return;
        }
        
        // Oblicz velocity i uruchom momentum
        const velocity = this.calculateVelocity();
        this.startMomentum(velocity);
    }

    // MOMENTUM - uproszczone
    startMomentum(velocity) {
        if (isNaN(velocity) || !isFinite(velocity) || Math.abs(velocity) < 0.1) {
            // Snap do najbliższego elementu
            const nearestElement = this.getNearestElement(this.currentPosition);
            this.snapToElement(nearestElement);
            return;
        }
        
        // Oblicz ile elementów przeskoczyć na podstawie velocity
        const velocityStrength = Math.abs(velocity);
        let elementsToMove = 0;
        
        if (velocityStrength > 10) elementsToMove = 3;
        else if (velocityStrength > 5) elementsToMove = 2;
        else if (velocityStrength > 1) elementsToMove = 1;
        
        if (elementsToMove === 0) {
            const nearestElement = this.getNearestElement(this.currentPosition);
            this.snapToElement(nearestElement);
            return;
        }
        
        // Znajdź docelowy element
        const currentElement = this.getElementAtPosition(this.currentPosition);
        const direction = velocity > 0 ? -1 : 1; // Velocity dodatnie = drag w prawo = idź w lewo
        let targetElement = currentElement + (elementsToMove * direction);
        
        // Clamp do dostępnych elementów
        targetElement = Math.max(0, Math.min(this.originalItems.length - 1, targetElement));
        
        console.log(`🚀 Momentum: ${currentElement} → ${targetElement} (velocity: ${velocity.toFixed(2)})`);
        
        this.snapToElement(targetElement);
    }

    // VELOCITY TRACKING
    addPositionToHistory(x, timestamp) {
        this.lastPositions.push({ x, timestamp });
        
        // Usuń stare pozycje (starsze niż 100ms)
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
        
        return deltaTime === 0 ? 0 : deltaX / deltaTime;
    }

    // NAVIGATION - uproszczone
    nextSlide() {
        const currentElement = this.getElementAtPosition(this.currentPosition);
        const nextElement = Math.min(this.originalItems.length - 1, currentElement + 1);
        
        if (nextElement !== currentElement) {
            this.snapToElement(nextElement);
        }
    }

    prevSlide() {
        const currentElement = this.getElementAtPosition(this.currentPosition);
        const prevElement = Math.max(0, currentElement - 1);
        
        if (prevElement !== currentElement) {
            this.snapToElement(prevElement);
        }
    }

    // WHEEL SCROLL
    setupWheelListeners() {
        if (!this.options.enableWheelScroll) return;
        
        this.container.addEventListener('wheel', (e) => {
            this.handleWheelScroll(e);
        }, { passive: false });
    }

    handleWheelScroll(e) {
        const deltaX = e.deltaX;
        const deltaY = e.deltaY;
        
        const isHorizontalScroll = Math.abs(deltaX) > Math.abs(deltaY);
        
        if (!isHorizontalScroll || this.options.direction !== 'horizontal') {
            return;
        }
        
        this.stopAllAnimations();
        e.preventDefault();
        
        this.wheelAccumulator += deltaX;
        this.isWheelScrolling = true;
        
        const movement = deltaX * 0.8;
        const newPosition = this.currentPosition + movement;
        this.setPosition(newPosition);
        
        if (this.wheelTimeout) {
            clearTimeout(this.wheelTimeout);
        }
        
        this.wheelTimeout = setTimeout(() => {
            this.endWheelScroll();
        }, this.wheelDebounceTime);
    }

    endWheelScroll() {
        if (!this.isWheelScrolling) return;
        
        this.isWheelScrolling = false;
        this.wheelAccumulator = 0;
        
        // Snap do najbliższego elementu
        const nearestElement = this.getNearestElement(this.currentPosition);
        this.snapToElement(nearestElement);
    }

    // NAVIGATION LISTENERS
    setupNavigationListeners() {
        const navElements = document.querySelectorAll(`[for-slider="${this.sliderId}"]`);
        
        navElements.forEach(navElement => {
            navElement.addEventListener('click', (e) => {
                e.preventDefault();
                
                if (navElement.classList.contains('arcanov-slider__navigation--next')) {
                    this.nextSlide();
                } else if (navElement.classList.contains('arcanov-slider__navigation--prev')) {
                    this.prevSlide();
                }
            });
            
            navElement.style.cursor = 'pointer';
        });
    }

    // KEYBOARD LISTENERS
    setupKeyboardListeners() {
        this.container.addEventListener('mouseenter', () => this.setHovered(true));
        this.container.addEventListener('mouseleave', () => this.setHovered(false));
        
        if (!window.arcanovKeyboardListenerAdded) {
            window.arcanovKeyboardListenerAdded = true;
            
            document.addEventListener('keydown', (e) => {
                const hoveredSlider = this.getHoveredSlider();
                if (!hoveredSlider) return;
                
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) {
                    return;
                }
                
                switch(e.key) {
                    case 'ArrowLeft':
                        e.preventDefault();
                        hoveredSlider.prevSlide();
                        break;
                    case 'ArrowRight':
                        e.preventDefault();
                        hoveredSlider.nextSlide();
                        break;
                }
            });
        }
    }

    setHovered(isHovered) {
        this.isHovered = isHovered;
        
        if (isHovered) {
            if (window.arcanovSliders) {
                Object.values(window.arcanovSliders).forEach(slider => {
                    if (slider !== this) {
                        slider.isHovered = false;
                        slider.container.classList.remove('arcanov-slider--hovered');
                    }
                });
            }
            this.container.classList.add('arcanov-slider--hovered');
        } else {
            this.container.classList.remove('arcanov-slider--hovered');
        }
    }

    getHoveredSlider() {
        if (!window.arcanovSliders) return null;
        return Object.values(window.arcanovSliders).find(slider => slider.isHovered) || null;
    }

    // RESIZE
    handleResizeDebounced() {
        if (this.resizeTimeout) clearTimeout(this.resizeTimeout);
        
        this.resizeTimeout = setTimeout(() => {
            this.handleResize();
        }, this.resizeDebounceTime);
    }

    handleResize() {
        const newWidth = this.container.offsetWidth;
        
        if (newWidth === this.containerWidth || newWidth <= 0) return;
        
        console.log(`🔄 Resize: ${this.containerWidth}px → ${newWidth}px`);
        
        // Zapamiętaj aktualny element
        const currentElement = this.getElementAtPosition(this.currentPosition);
        
        this.containerWidth = newWidth;
        
        // Przelicz wymiary jeśli nie ma zdefiniowanej szerokości
        if (!this.styleConfig.width) {
            this.calculateDimensions();
        }
        
        // Zaktualizuj boundaries dla non-infinite
        if (!this.options.infinite) {
            this.maxPosition = Math.max(0, this.totalContentWidth - this.containerWidth);
        }
        
        // Przywróć pozycję tego samego elementu
        this.snapToElement(currentElement, false);
    }

    // UTILITY
    stopAllAnimations() {
        this.isMomentumAnimating = false;
        this.velocity = 0;
        
        this.isAutoAnimating = false;
        
        if (this.wheelTimeout) {
            clearTimeout(this.wheelTimeout);
            this.wheelTimeout = null;
        }
        this.isWheelScrolling = false;
        this.wheelAccumulator = 0;
    }

    // SLIDESHOW - podstawowe funkcje (można rozszerzyć później)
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

    startSlideshowCycle() {
        if (!this.isSlideshow) return;
        
        this.slideshowTimer = setTimeout(() => {
            if (!this.isSlideshow) return;
            
            if (this.slideshowDirection > 0) {
                this.nextSlide();
            } else {
                this.prevSlide();
            }
            
            setTimeout(() => {
                if (this.isSlideshow) {
                    this.startSlideshowCycle();
                }
            }, 300);
            
        }, this.slideshowInterval);
    }

    // PUBLIC API METHODS
    startAutoSlideshow(direction = 1, interval = 3000) {
        this.startSlideshow(direction, interval);
    }

    stopAutoSlideshow() {
        this.stopSlideshow();
    }
}

// Initialize all sliders on the page
const sliders = document.querySelectorAll('.arcanov-slider');

sliders.forEach((slider, i) => {
    const sliderId = slider.getAttribute('slider-id');
    if (!sliderId) return;

    let options = {};
    
    const configData = slider.getAttribute('data-config');
    let config = {};
    if (configData) {
        try {
            config = JSON.parse(configData);
        } catch (e) {
            console.warn('Invalid slider config JSON:', configData);
        }
    }

    options.direction = 'horizontal';
    options.enableWheelScroll = !slider.classList.contains('arcanov-slider--no-wheel-scroll');

    const sliderInstance = new InfiniteSlider(slider, options);
    
    if (!window.arcanovSliders) {
        window.arcanovSliders = {};
    }
    window.arcanovSliders[sliderId] = sliderInstance;

    setTimeout(() => {
        if (config.autoSlideshow && config.autoSlideshow.enabled) {
            sliderInstance.startSlideshow(
                config.autoSlideshow.direction, 
                config.autoSlideshow.interval
            );
        }
    }, 500);
});

// API for external scripts
window.arcanovSliderAPI = {
    getSlider: (sliderId) => {
        return window.arcanovSliders ? window.arcanovSliders[sliderId] : null;
    },
    
    getAllSliders: () => {
        return window.arcanovSliders || {};
    },
    
    getHoveredSlider: () => {
        if (!window.arcanovSliders) return null;
        return Object.values(window.arcanovSliders).find(slider => slider.isHovered) || null;
    }
};