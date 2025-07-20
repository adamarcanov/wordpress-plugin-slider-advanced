class InfiniteSlider {
    constructor(container, options = {}) {
        this.container = container;
        this.track = container.querySelector('.arcanov-slider__row');
        this.sliderId = container.getAttribute('slider-id');
        
        // Get styles from data-style
        const styleData = container.getAttribute('data-style');
        this.styleConfig = styleData ? JSON.parse(styleData) : {};
        
        // Get configuration from data-config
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
        this.itemWidth = this.calculateItemWidth();
        
        this.currentOffset = 0;
        this.baseOffset = 0;
        this.isDragging = false;
        this.startX = 0;
        this.startY = 0;
        this.startOffset = 0;
        this.visibleItemsOffset = 8; // Number of items to show on each side in infinite mode
        this.visibleItemsOffsetRight = 8;

        // Direction detection properties
        this.dragDirection = null;
        this.dragDirectionThreshold = 5;
        this.isDirectionSet = false;
        
        // Hover/active properties
        this.isHovered = false;
        this.lastHoverTime = 0;
        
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
        
        // Wheel scroll properties
        this.isWheelScrolling = false;
        this.wheelAccumulator = 0;
        this.wheelThreshold = 50;
        this.wheelTimeout = null;
        this.wheelDebounceTime = 150;

        // Resize handling properties
        this.resizeTimeout = null;
        this.resizeDebounceTime = 1000; // Heavy operations delay
        this.resizeThrottleTime = 1; // 16 // ~60fps for immediate corrections
        this.isResizing = false;
        this.positionAfterImmediate = undefined;
        this.lastThrottleTime = 0;
        
        // Performance counters
        this.immediateCallCount = 0;
        this.heavyCallCount = 0;
        
        this.options = {
            infinite: config.isInfiniteLoop !== false,
            steps: options.steps || false,
            animating: options.animating || false,
            startPosition: options.startPosition || null,
            direction: options.direction || 'horizontal',
            enableWheelScroll: config.enableWheelScroll !== false
        };

        this.maxOffset = 0; // START
        this.minOffset = 0; // END

        this.init();
        this.setupEventListeners();
        this.setupNavigationListeners();
        this.setupKeyboardListeners();
        this.setupWheelListeners();
        this.setupResizeListeners();
    }

    // Throttle utility function
    throttle(func, limit) {
        return (...args) => {
            const now = Date.now();
            const timeSinceLastCall = now - this.lastThrottleTime;
            
            if (timeSinceLastCall >= limit) {
                // Debug: Show throttle in action
                if (this.resizeThrottleTime > 50) {
                    console.log(`⚡ THROTTLE: Executed after ${timeSinceLastCall}ms (limit: ${limit}ms)`);
                }
                
                this.lastThrottleTime = now;
                return func.apply(this, args);
            } else {
                // Debug: Show blocked calls
                if (this.resizeThrottleTime > 50) {
                    const timeUntilNext = limit - timeSinceLastCall;
                    console.log(`🔴 THROTTLE: Blocked (need ${timeUntilNext}ms more)`);
                }
            }
        };
    }

    // Debounce utility function
    debounce(func, delay) {
        return (...args) => {
            if (this.resizeTimeout) {
                clearTimeout(this.resizeTimeout);
            }
            
            this.resizeTimeout = setTimeout(() => {
                func.apply(this, args);
            }, delay);
        };
    }

    // Setup resize listeners with throttle/debounce system
    setupResizeListeners() {
        // Throttled immediate corrections (60fps)
        const throttledImmediate = this.throttle(this.handleResizeImmediate.bind(this), this.resizeThrottleTime);
        
        // Debounced heavy operations (1s delay)
        const debouncedHeavy = this.debounce(this.handleResizeHeavy.bind(this), this.resizeDebounceTime);
        
        window.addEventListener('resize', () => {
            // Immediate position correction (throttled)
            throttledImmediate(); 
            
            // Heavy operations (debounced)
            debouncedHeavy();
        });
    }

    // Immediate position correction (throttled, standalone)
    handleResizeImmediate() {
        const newWidth = this.container.offsetWidth;
        const previousWidth = this.containerWidth;
        
        // Skip if size didn't change or invalid
        if (newWidth === previousWidth || newWidth <= 0) {
            return;
        }
        
        // Remove redundant rate limiting - throttle handles this now
        this.immediateCallCount++;
        
        // Debug: Show execution with throttle time
        if (this.resizeThrottleTime > 50) {
            console.log(`⚡ IMMEDIATE: ${previousWidth}px → ${newWidth}px [call #${this.immediateCallCount}] [throttle: ${this.resizeThrottleTime}ms]`);
        }
        
        // Save absolute position BEFORE change
        let absolutePositionFromStart = 0;
        
        if (this.options.infinite && this.track.children.length > 0) {
            // Find first element (data-sequence="0")
            let firstElementIndex = -1;
            for (let i = 0; i < this.track.children.length; i++) {
                const sequence = parseInt(this.track.children[i].getAttribute('data-sequence') || -1);
                if (sequence === 0) {
                    firstElementIndex = i;
                    break;
                }
            }
            
            if (firstElementIndex >= 0) {
                const firstElementPositionInTrack = firstElementIndex * this.itemWidth;
                const firstElementPositionInContainer = this.currentOffset + firstElementPositionInTrack;
                absolutePositionFromStart = -firstElementPositionInContainer;
            } else {
                absolutePositionFromStart = -this.currentOffset;
            }
        } else {
            absolutePositionFromStart = -this.currentOffset;
        }
        
        // Update container width
        this.containerWidth = newWidth;
        
        // Recalculate item width
        const oldItemWidth = this.itemWidth;
        this.itemWidth = this.calculateItemWidth();
        
        // Check actual element width as backup
        if (this.track.children.length > 0) {
            const actualWidth = this.track.children[0].offsetWidth;
            if (actualWidth > 0 && Math.abs(actualWidth - this.itemWidth) > 5) {
                this.itemWidth = actualWidth;
            }
        }
        
        // Scale absolute position proportionally
        const scaledAbsolutePosition = (absolutePositionFromStart / oldItemWidth) * this.itemWidth;
        
        if (this.options.infinite) {
            // Find where first element is now after resize
            let firstElementIndex = -1;
            for (let i = 0; i < this.track.children.length; i++) {
                const sequence = parseInt(this.track.children[i].getAttribute('data-sequence') || -1);
                if (sequence === 0) {
                    firstElementIndex = i;
                    break;
                }
            }
            
            if (firstElementIndex >= 0) {
                const firstElementPositionInTrack = firstElementIndex * this.itemWidth;
                const desiredFirstElementPositionInContainer = -scaledAbsolutePosition;
                this.currentOffset = desiredFirstElementPositionInContainer - firstElementPositionInTrack;
            } else {
                this.currentOffset = scaledAbsolutePosition;
            }
            
            // Update baseOffset for consistency
            this.baseOffset = -this.itemWidth * 4;
        } else {
            // Non-infinite: simpler calculation
            const totalWidth = this.originalItems.length * this.itemWidth;
            this.maxOffset = 0;
            this.minOffset = this.containerWidth - totalWidth;
            
            this.currentOffset = scaledAbsolutePosition;
            this.currentOffset = this.clampOffset(this.currentOffset);
            this.baseOffset = this.currentOffset;
        }
        
        // Apply position with requestAnimationFrame for smoothness
        requestAnimationFrame(() => {
            this.updateTransform();
        });
        
        // Save position for handleResizeHeavy
        this.positionAfterImmediate = this.currentOffset;
    }

    // Heavy resize operations (debounced, standalone)
    handleResizeHeavy() {
        const newWidth = this.container.offsetWidth;
        
        this.heavyCallCount++;
        
        // Mark heavy operations in progress
        this.isResizing = true;
        
        // Stop ongoing animations during heavy operations
        const wasAnimating = this.isAutoAnimating;
        const wasSlideshow = this.isSlideshow;
        this.stopAllAnimations();
        this.stopSlideshow();
        
        if (this.options.infinite) {
            // Update visible items count for new container width
            const newVisibleItems = Math.ceil(this.containerWidth / this.itemWidth) + this.visibleItemsOffset;
            
            // Only repopulate if the number of visible items changed significantly
            const itemCountDifference = Math.abs(newVisibleItems - this.visibleItems);
            if (itemCountDifference > 2) {
                this.visibleItems = newVisibleItems;
                
                // Preserve position set by handleResizeImmediate
                if (this.positionAfterImmediate !== undefined) {
                    // Batch DOM operations
                    this.populateTrack();
                    
                    // Restore position set by immediate
                    this.currentOffset = this.positionAfterImmediate;
                    this.baseOffset = -this.itemWidth * 4;
                    
                    // Apply with requestAnimationFrame for smoothness
                    requestAnimationFrame(() => {
                        this.updateTransform();
                    });
                } else {
                    // Fallback - preserve absolute position method
                    let absolutePositionFromStart = 0;
                    let firstElementIndex = -1;
                    for (let i = 0; i < this.track.children.length; i++) {
                        const sequence = parseInt(this.track.children[i].getAttribute('data-sequence') || -1);
                        if (sequence === 0) {
                            firstElementIndex = i;
                            break;
                        }
                    }
                    
                    if (firstElementIndex >= 0) {
                        const firstElementPositionInTrack = firstElementIndex * this.itemWidth;
                        const firstElementPositionInContainer = this.currentOffset + firstElementPositionInTrack;
                        absolutePositionFromStart = -firstElementPositionInContainer;
                    } else {
                        absolutePositionFromStart = -this.currentOffset;
                    }
                    
                    this.populateTrack();
                    
                    // Restore position
                    firstElementIndex = -1;
                    for (let i = 0; i < this.track.children.length; i++) {
                        const sequence = parseInt(this.track.children[i].getAttribute('data-sequence') || -1);
                        if (sequence === 0) {
                            firstElementIndex = i;
                            break;
                        }
                    }
                    
                    if (firstElementIndex >= 0) {
                        const firstElementPositionInTrack = firstElementIndex * this.itemWidth;
                        const desiredFirstElementPositionInContainer = -absolutePositionFromStart;
                        this.currentOffset = desiredFirstElementPositionInContainer - firstElementPositionInTrack;
                    } else {
                        this.currentOffset = absolutePositionFromStart;
                    }
                    
                    this.baseOffset = -this.itemWidth * 4;
                    
                    requestAnimationFrame(() => {
                        this.updateTransform();
                    });
                }
            } else {
                this.visibleItems = newVisibleItems;
            }
        }
        
        // Resume animations after heavy operations complete
        setTimeout(() => {
            if (wasSlideshow && this.shouldResumeSlideshow) {
                this.resumeSlideshow();
            }
            if (wasAnimating && this.shouldResumeAuto) {
                this.resumeAutoAnimation();
            }
            
            // Mark heavy operations as complete
            this.isResizing = false;
            
            // Clean up
            this.positionAfterImmediate = undefined;
        }, 100);
    }

    calculateItemWidth() {
        if (this.originalItems.length === 0) return 200;
        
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
        
        return this.originalItems[0].offsetWidth || 200;
    }

    init() {
        this.containerWidth = this.container.offsetWidth;
        
        if (this.options.infinite) {
            this.visibleItems = Math.ceil(this.containerWidth / this.itemWidth) + this.visibleItemsOffset;
            this.populateTrack();
            this.baseOffset = -this.itemWidth * 4;
            
            // Find first element (sequence=0) position and adjust currentOffset to show it at left edge
            let firstElementIndex = -1;
            for (let i = 0; i < this.track.children.length; i++) {
                const sequence = parseInt(this.track.children[i].getAttribute('data-sequence') || -1);
                if (sequence === 0) {
                    firstElementIndex = i;
                    break;
                }
            }
            
            if (firstElementIndex >= 0) {
                // Position currentOffset so first element (sequence=0) is at left edge (position 0)
                const firstElementPositionInTrack = firstElementIndex * this.itemWidth;
                this.currentOffset = -firstElementPositionInTrack;
            } else {
                // Fallback to baseOffset if first element not found
                this.currentOffset = this.baseOffset;
            }
        } else {
            this.visibleItems = this.originalItems.length;
            const totalWidth = this.originalItems.length * this.itemWidth;
            this.maxOffset = 0; // START
            this.minOffset = this.containerWidth - totalWidth; // END
            
            this.baseOffset = 0;
            this.currentOffset = 0;
        }
        
        if (this.options.startPosition && this.options.startPosition.x) {
            this.currentOffset += this.options.startPosition.x;
        }
        
        if (this.options.animating && this.options.animating.x) {
            const speed = Math.abs(this.options.animating.x) * 100;
            const direction = this.options.animating.x > 0 ? 1 : -1;
            this.startAutoAnimation(direction, speed);
        }
        
        this.updateTransform();
    }

    populateTrack() {
        const originalElements = Array.from(this.track.children);
        this.track.innerHTML = '';
        
        for (let i = 0; i < this.visibleItems; i++) {
            const originalIndex = i % originalElements.length;
            const clonedElement = originalElements[originalIndex].cloneNode(true);
            clonedElement.setAttribute('data-sequence', originalIndex);
            this.track.appendChild(clonedElement);
        }
    }

    clampOffset(offset) {
        if (this.options.infinite) return offset;
        return Math.max(this.minOffset, Math.min(this.maxOffset, offset));
    }

    addItemAtPosition(itemIndex, direction) {
        if (!this.options.infinite) return;
        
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
        if (!this.options.infinite) return;
        
        if (direction === 'right' && this.track.lastElementChild) {
            this.track.removeChild(this.track.lastElementChild);
        } else if (direction === 'left' && this.track.firstElementChild) {
            this.track.removeChild(this.track.firstElementChild);
        }
    }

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
        const isSliderHorizontal = this.options.direction === 'horizontal';
        
        if (!isHorizontalScroll || !isSliderHorizontal) {
            return;
        }
        
        if (this.isSlideshow) {
            this.pauseSlideshow();
        }
        if (this.isAutoAnimating) {
            this.pauseAutoAnimation();
        }
        
        e.preventDefault();
        
        this.wheelAccumulator += deltaX;
        this.isWheelScrolling = true;
        
        const sensitivity = 0.8;
        const movement = deltaX * sensitivity;
        
        const newOffset = this.currentOffset - movement;
        this.currentOffset = this.clampOffset(newOffset);
        
        this.checkAndAddElements();
        this.updateTransform();
        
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
        
        const accumulatedMovement = Math.abs(this.wheelAccumulator);
        
        if (accumulatedMovement > this.wheelThreshold) {
            const direction = this.wheelAccumulator > 0 ? -1 : 1;
            const velocity = Math.min(accumulatedMovement / 100, 8) * direction;
            
            this.startMomentum(velocity);
        } else {
            this.snapToPosition();
        }
        
        this.wheelAccumulator = 0;
        
        setTimeout(() => {
            this.resumeAutoAnimation();
            this.resumeSlideshow();
        }, 100);
    }

    setupNavigationListeners() {
        const navElements = document.querySelectorAll(`[for-slider="${this.sliderId}"]`);
        
        navElements.forEach(navElement => {
            navElement.addEventListener('click', (e) => {
                e.preventDefault();
                
                if (navElement.classList.contains('arcanov-slider__navigation--next')) {
                    this.moveRightSmooth();
                } else if (navElement.classList.contains('arcanov-slider__navigation--prev')) {
                    this.moveLeftSmooth();
                }
            });
            
            navElement.style.cursor = 'pointer';
        });
    }

    setupKeyboardListeners() {
        this.container.addEventListener('mouseenter', () => {
            this.setHovered(true);
        });
        
        this.container.addEventListener('mouseleave', () => {
            this.setHovered(false);
        });
        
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
                    case 'ArrowUp':
                        if (hoveredSlider.options.direction === 'vertical') {
                            e.preventDefault();
                            hoveredSlider.prevSlide();
                        }
                        break;
                    case 'ArrowDown':
                        if (hoveredSlider.options.direction === 'vertical') {
                            e.preventDefault();
                            hoveredSlider.nextSlide();
                        }
                        break;
                }
            });
        }
    }

    setHovered(isHovered) {
        this.isHovered = isHovered;
        this.lastHoverTime = Date.now();
        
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

    determineDragDirection(deltaX, deltaY) {
        const absX = Math.abs(deltaX);
        const absY = Math.abs(deltaY);
        
        if (absX < this.dragDirectionThreshold && absY < this.dragDirectionThreshold) {
            return null;
        }
        
        if (absX > absY) {
            return 'horizontal';
        } else {
            return 'vertical';
        }
    }

    isValidDragDirection(dragDirection) {
        if (!dragDirection) return false;
        
        if (this.options.direction === 'horizontal') {
            return dragDirection === 'horizontal';
        }
        
        if (this.options.direction === 'vertical') {
            return dragDirection === 'vertical';
        }
        
        return true;
    }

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
        
        const newOffset = this.currentOffset + this.autoVelocity;
        this.currentOffset = this.clampOffset(newOffset);
        
        this.checkAndAddElements();
        this.updateTransform();
        
        requestAnimationFrame(() => this.animateAuto());
    }

    stopAllAnimations() {
        this.stopMomentum();
        this.stopAutoAnimation();
        
        if (this.wheelTimeout) {
            clearTimeout(this.wheelTimeout);
            this.wheelTimeout = null;
        }
        this.isWheelScrolling = false;
        this.wheelAccumulator = 0;
    }

    updateTransform() {
        this.track.style.transform = `translateX(${this.currentOffset}px)`;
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

        this.track.addEventListener('touchstart', (e) => {
            if (this.isMomentumAnimating || this.isAutoAnimating) {
                if (this.isAutoAnimating) {
                    this.pauseAutoAnimation();
                }
                this.stopMomentum();
            }
            
            if (this.isSlideshow) {
                this.pauseSlideshow();
            }
            
            this.startDrag(e.touches[0]);
        }, { passive: false });

        this.track.addEventListener('touchmove', (e) => {
            if (this.isDragging) {
                const shouldHandleDrag = this.drag(e.touches[0]);
                
                if (shouldHandleDrag) {
                    e.preventDefault();
                }
            }
        }, { passive: false });

        this.track.addEventListener('touchend', (e) => {
            this.endDrag();
            setTimeout(() => this.resumeSlideshow(), 100);
        }, { passive: false });
    }

    startDrag(e) {
        if (this.isAutoAnimating) {
            this.pauseAutoAnimation();
        }
        this.stopMomentum();
        
        this.isDragging = true;
        this.startX = e.clientX;
        this.startY = e.clientY;
        this.startOffset = this.currentOffset;
        this.track.style.cursor = 'grabbing';
        
        this.dragDirection = null;
        this.isDirectionSet = false;
        
        this.lastPositions = [];
        const now = Date.now();
        this.addPositionToHistory(e.clientX, now);
    }

    drag(e) {
        if (!this.isDragging) return false;
        
        const deltaX = e.clientX - this.startX;
        const deltaY = e.clientY - this.startY;
        
        if (!this.isDirectionSet) {
            const detectedDirection = this.determineDragDirection(deltaX, deltaY);
            
            if (detectedDirection) {
                this.dragDirection = detectedDirection;
                this.isDirectionSet = true;
                
                if (!this.isValidDragDirection(this.dragDirection)) {
                    return false;
                }
            } else {
                return false;
            }
        }
        
        if (!this.isValidDragDirection(this.dragDirection)) {
            return false;
        }
        
        const delta = this.options.direction === 'horizontal' ? deltaX : deltaY;
        const newOffset = this.startOffset + delta;
        this.currentOffset = this.clampOffset(newOffset);
        
        const now = Date.now();
        this.addPositionToHistory(e.clientX, now);
        
        this.checkAndAddElements();
        this.updateTransform();
        
        return true;
    }

    checkAndAddElements() {
        if (!this.options.infinite) return; // Don't add/remove elements in non-infinite mode
        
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
        
        const rightThreshold = -this.itemWidth * (this.visibleItems - this.visibleItemsOffsetRight);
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
        
        this.dragDirection = null;
        this.isDirectionSet = false;
        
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
        if (velocityStrength > 14) {
            elementsToMove = 4;
        } else if (velocityStrength > 10) {
            elementsToMove = 3;
        } else if (velocityStrength > 6) {
            elementsToMove = 2;
        } else if (velocityStrength > 0.2) {
            elementsToMove = 1;
        }
        
        // Calculate targetOffset
        const currentElementOffset = this.currentOffset - this.baseOffset;
        const currentElementsMoved = Math.round(currentElementOffset / this.itemWidth);
        
        let targetElementsMoved;
        if (elementsToMove === 0) {
            targetElementsMoved = currentElementsMoved;
        } else {
            targetElementsMoved = currentElementsMoved + (elementsToMove * direction);
        }
        
        let targetOffset = this.baseOffset + (targetElementsMoved * this.itemWidth);
        if (!this.options.infinite) targetOffset = this.clampOffset(targetOffset);
        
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
        
        const newOffset = this.currentOffset + this.velocity;
        this.currentOffset = this.clampOffset(newOffset);
        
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
        this.currentOffset = this.clampOffset(this.baseOffset);
        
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
        this.currentOffset = this.clampOffset(this.baseOffset);
        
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

    setDirection(direction) {
        this.options.direction = direction;
    }

    setDirectionThreshold(threshold) {
        this.dragDirectionThreshold = threshold;
    }

    enableWheelScroll() {
        this.options.enableWheelScroll = true;
    }

    disableWheelScroll() {
        this.options.enableWheelScroll = false;
    }

    setWheelSensitivity(sensitivity) {
        this.wheelSensitivity = Math.max(0.1, Math.min(5.0, sensitivity));
    }

    setWheelThreshold(threshold) {
        this.wheelThreshold = Math.max(10, threshold);
    }

    setResizeDebounceTime(time) {
        this.resizeDebounceTime = Math.max(100, time); // minimum 100ms
    }

    setResizeThrottleTime(time) {
        this.resizeThrottleTime = Math.max(1, time); // minimum 1ms
        console.log(`🔧 Resize throttle time changed to: ${this.resizeThrottleTime}ms`);
    }
}

// Initialize all sliders on the page
const sliders = document.querySelectorAll('.arcanov-slider');

sliders.forEach((slider, i) => {
    const sliderId = slider.getAttribute('slider-id');
    if (!sliderId) return;

    let options = {};
    
    if (slider.classList.contains('arcanov-slider--infinite-loop')) {
        options.infinite = true;
    }
    
    if (slider.classList.contains('arcanov-slider--moving-by-steps')) {
        options.steps = true;
    }
    
    if (slider.classList.contains('arcanov-slider--animating')) {
        options.animating = { x: i % 2 == 0 ? 0.5 : -0.5 };
        options.startPosition = i % 2 == 0 ? { x: -400 } : undefined;
    }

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
        } else if (config.autoAnimation && config.autoAnimation.enabled) {
            sliderInstance.startAutoAnimation(
                config.autoAnimation.direction, 
                config.autoAnimation.speed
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
    },

    // Test throttle performance
    setThrottleTime: (sliderId, time) => {
        const slider = window.arcanovSliders ? window.arcanovSliders[sliderId] : null;
        if (slider) {
            slider.setResizeThrottleTime(time);
        }
    }
};