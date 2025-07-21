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
        this.visibleItemsOffsetRight = 8; // Number of items to show on the right side in infinite mode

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
        this.slideshowDirection = 1;
        this.shouldResumeSlideshow = false;
        this.slideshowStartTime = 0;
        this.slideshowPausedTime = 0;
        this.slideshowElapsedBeforePause = 0;
        
        // Progress bar properties
        this.progressBar = container.querySelector('.arcanov-slider__progress');
        this.progressFill = this.progressBar ? this.progressBar.querySelector('.arcanov-slider__progress-fill') : null;
        this.progressConfig = config.autoSlideshow?.progressBar || { enabled: false, type: 'linear' };
        this.progressAnimationFrame = null;
        
        // Velocity tracking
        this.lastPositions = [];
        this.maxHistoryLength = 5;
        
        // Wheel scroll properties
        this.isWheelScrolling = false;
        this.wheelAccumulator = 0;
        this.wheelThreshold = 50;
        this.wheelTimeout = null;
        this.wheelDebounceTime = 150;

        // Resize debouncing properties
        this.resizeTimeout = null;
        this.resizeDebounceTime = 1000; // 1 sekunda
        this.isResizing = false;
        
        // Wrap around animation properties
        this.wrapAroundDuration = 500; // Duration for wrap around animation
        this.wrapAroundEasing = 'ease-out'; // CSS easing for wrap around
        
        this.options = {
            infinite: config.isInfiniteLoop !== false,
            steps: options.steps || false,
            animating: options.animating || false,
            startPosition: options.startPosition || null,
            direction: options.direction || 'horizontal',
            enableWheelScroll: config.enableWheelScroll !== false,
            readingDirection: config.readingDirection || 'ltr' // 'ltr' or 'rtl'
        };

        this.maxOffset = 0; // START
        this.minOffset = 0; // END

        this.init();
        this.setupEventListeners();
        this.setupNavigationListeners();
        this.setupKeyboardListeners();
        this.setupWheelListeners();
        window.addEventListener('resize', () => this.handleResizeDebounced());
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
            this.currentOffset = this.baseOffset;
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

    // Progress Bar Methods
    updateProgressBar(progress) {
        if (!this.progressFill) return;
        
        // Clamp progress between 0 and 1
        progress = Math.max(0, Math.min(1, progress));
        
        if (this.progressConfig.type === 'circular') {
            const circumference = 62.83; // 2 * PI * 10
            const offset = circumference - (progress * circumference);
            this.progressFill.style.strokeDashoffset = offset;
        } else {
            this.progressFill.style.width = `${progress * 100}%`;
        }
    }

    updateProgressFromSlideshowState() {
        if (!this.progressBar || !this.progressConfig.enabled || !this.isSlideshow) {
            return;
        }
        
        let progress = 0;
        
        if (this.slideshowPausedTime > 0) {
            // Currently paused - show progress up to pause point
            progress = this.slideshowElapsedBeforePause / this.slideshowInterval;
        } else {
            // Currently running - calculate current progress
            const now = Date.now();
            const totalElapsed = this.slideshowElapsedBeforePause + (now - this.slideshowStartTime);
            progress = totalElapsed / this.slideshowInterval;
        }
        
        this.updateProgressBar(progress);
        
        // Continue animation if slideshow is running
        if (this.isSlideshow && this.slideshowPausedTime === 0) {
            this.progressAnimationFrame = requestAnimationFrame(() => this.updateProgressFromSlideshowState());
        }
    }

    // Check if slider is at boundaries (for non-infinite mode)
    isAtStart() {
        if (this.options.infinite) return false;
        return this.currentOffset >= this.maxOffset - 10; // 10px tolerance
    }

    isAtEnd() {
        if (this.options.infinite) return false;
        return this.currentOffset <= this.minOffset + 10; // 10px tolerance
    }

    // Jump to opposite end for wrap-around with smooth animation
    jumpToStart() {
        if (this.options.infinite) return;
        
        this.track.style.transition = `transform ${this.wrapAroundDuration}ms ${this.wrapAroundEasing}`;
        this.currentOffset = this.maxOffset;
        this.baseOffset = this.currentOffset;
        this.updateTransform();
        
        setTimeout(() => {
            this.track.style.transition = 'none';
        }, this.wrapAroundDuration);
    }

    jumpToEnd() {
        if (this.options.infinite) return;
        
        this.track.style.transition = `transform ${this.wrapAroundDuration}ms ${this.wrapAroundEasing}`;
        this.currentOffset = this.minOffset;
        this.baseOffset = this.currentOffset;
        this.updateTransform();
        
        setTimeout(() => {
            this.track.style.transition = 'none';
        }, this.wrapAroundDuration);
    }

    // Execute movement with reading-direction-aware wrap around for non-infinite mode
    executeMovement(direction, allowWrapAround = false, fromSlideshow = false) {
        // Check if we need to wrap around in non-infinite mode based on reading direction
        let shouldWrapAround = false;
        
        if (!this.options.infinite && allowWrapAround) {
            // Reading direction determines wrap around behavior
            if (this.options.readingDirection === 'ltr') {
                // LTR: Only wrap from end to start (like turning page in book)
                if (direction > 0 && this.isAtEnd()) {
                    shouldWrapAround = true;
                }
            } else if (this.options.readingDirection === 'rtl') {
                // RTL: Only wrap from start to end (Arabic/Hebrew reading pattern)
                if (direction < 0 && this.isAtStart()) {
                    shouldWrapAround = true;
                }
            }
        }
        
        if (shouldWrapAround) {
            // For slideshow wrap around, don't stop slideshow
            if (!fromSlideshow && this.isSlideshow) {
                this.stopSlideshow();
                this.shouldResumeSlideshow = true;
            }
            
            // Jump to opposite end based on reading direction
            if (this.options.readingDirection === 'ltr') {
                this.jumpToStart(); // End reached, go to start
            } else {
                this.jumpToEnd(); // Start reached, go to end
            }
            
            // If not from slideshow, restart slideshow after wrap around (wait for animation)
            if (!fromSlideshow && this.shouldResumeSlideshow) {
                setTimeout(() => {
                    if (this.shouldResumeSlideshow && !this.isSlideshow) {
                        this.startSlideshow(this.slideshowDirection, this.slideshowInterval);
                    }
                }, this.wrapAroundDuration + 100); // Wait for wrap around animation to complete + buffer
            }
            
            return true; // Indicate that wrap around occurred
        } else {
            // Normal movement
            if (direction > 0) {
                this.moveRightSmooth(fromSlideshow);
            } else {
                this.moveLeftSmooth(fromSlideshow);
            }
            return false; // Normal movement occurred
        }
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
        
        // Don't resume slideshow here - it will be handled by finalizePosition/snapToPosition
        setTimeout(() => {
            this.resumeAutoAnimation();
        }, 100);
    }

    setupNavigationListeners() {
        const navElements = document.querySelectorAll(`[for-slider="${this.sliderId}"]`);
        
        navElements.forEach(navElement => {
            navElement.addEventListener('click', (e) => {
                e.preventDefault();
                
                if (navElement.classList.contains('arcanov-slider__navigation--next')) {
                    this.nextSlideWithWrapAround();
                } else if (navElement.classList.contains('arcanov-slider__navigation--prev')) {
                    this.prevSlideWithWrapAround();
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
                        hoveredSlider.prevSlideWithWrapAround();
                        break;
                    case 'ArrowRight':
                        e.preventDefault();
                        hoveredSlider.nextSlideWithWrapAround();
                        break;
                    case 'ArrowUp':
                        if (hoveredSlider.options.direction === 'vertical') {
                            e.preventDefault();
                            hoveredSlider.prevSlideWithWrapAround();
                        }
                        break;
                    case 'ArrowDown':
                        if (hoveredSlider.options.direction === 'vertical') {
                            e.preventDefault();
                            hoveredSlider.nextSlideWithWrapAround();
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
            // Manual slide change - reset slideshow cycle completely
            this.stopSlideshow();
            this.shouldResumeSlideshow = true; // Allow it to restart later
        }
        
        this.stopAutoAnimation();
        this.stopMomentum();
        
        const requiredVelocity = 0.8;
        this.startMomentumFromButton(requiredVelocity);
    }

    moveRightSmooth(fromSlideshow = false) {
        if (this.isSlideshow && !fromSlideshow) {
            // Manual slide change - reset slideshow cycle completely
            this.stopSlideshow();
            this.shouldResumeSlideshow = true; // Allow it to restart later
        }
        
        this.stopAutoAnimation();
        this.stopMomentum();
        
        const requiredVelocity = -0.8;
        this.startMomentumFromButton(requiredVelocity);
    }

    // Button/Keyboard methods with wrap around support
    prevSlideWithWrapAround() {
        this.stopAutoAnimation();
        this.stopMomentum();
        this.executeMovement(-1, true, false);
    }

    nextSlideWithWrapAround() {
        this.stopAutoAnimation();
        this.stopMomentum();
        this.executeMovement(1, true, false);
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
        
        this.slideshowStartTime = 0;
        this.slideshowPausedTime = 0;
        this.slideshowElapsedBeforePause = 0;
        this.container.classList.remove('paused');
        
        if (this.progressAnimationFrame) {
            cancelAnimationFrame(this.progressAnimationFrame);
        }
        
        this.updateProgressBar(0);
    }

    pauseSlideshow() {
        if (!this.isSlideshow) return;
        
        // Pause the main slideshow timer
        this.isSlideshow = false;
        this.shouldResumeSlideshow = true;
        this.slideshowPausedTime = Date.now();
        
        // Calculate elapsed time before pause
        if (this.slideshowStartTime > 0) {
            this.slideshowElapsedBeforePause += this.slideshowPausedTime - this.slideshowStartTime;
        }
        
        // Clear the timer
        if (this.slideshowTimer) {
            clearTimeout(this.slideshowTimer);
            this.slideshowTimer = null;
        }
        
        this.container.classList.add('paused');
        
        // Stop progress animation
        if (this.progressAnimationFrame) {
            cancelAnimationFrame(this.progressAnimationFrame);
        }
    }

    resumeSlideshow() {
        if (!this.shouldResumeSlideshow || this.isSlideshow) return;
        
        this.isSlideshow = true;
        this.slideshowStartTime = Date.now();
        this.slideshowPausedTime = 0;
        
        // Calculate remaining time
        const remainingTime = this.slideshowInterval - this.slideshowElapsedBeforePause;
        
        this.container.classList.remove('paused');
        
        // Resume progress animation
        this.updateProgressFromSlideshowState();
        
        // Set timer for remaining time
        this.slideshowTimer = setTimeout(() => {
            if (!this.isSlideshow) return;
            
            // Use executeMovement with wrap around enabled for slideshow
            const wasWrapAround = this.executeMovement(this.slideshowDirection, true, true);
            
            // Different timing based on whether wrap around occurred
            const nextCycleDelay = wasWrapAround ? this.wrapAroundDuration + 100 : 300;
            
            setTimeout(() => {
                if (this.isSlideshow) {
                    this.startSlideshowCycle();
                }
            }, nextCycleDelay);
            
        }, Math.max(0, remainingTime));
    }

    startSlideshowCycle() {
        if (!this.isSlideshow) return;
        
        // Reset slideshow timing
        this.slideshowStartTime = Date.now();
        this.slideshowElapsedBeforePause = 0;
        this.slideshowPausedTime = 0;
        
        // Start progress animation
        this.updateProgressBar(0);
        this.updateProgressFromSlideshowState();
        
        this.slideshowTimer = setTimeout(() => {
            if (!this.isSlideshow) return;
            
            // Use executeMovement with wrap around enabled for slideshow
            const wasWrapAround = this.executeMovement(this.slideshowDirection, true, true);
            
            // Different timing based on whether wrap around occurred
            const nextCycleDelay = wasWrapAround ? this.wrapAroundDuration + 100 : 300;
            
            setTimeout(() => {
                if (this.isSlideshow) {
                    this.startSlideshowCycle();
                }
            }, nextCycleDelay);
            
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

    handleResizeDebounced() {
        this.isResizing = true;
        
        // clear previous timeout if it exists
        if (this.resizeTimeout) {
            clearTimeout(this.resizeTimeout);
        }
        
        // set a new timeout
        this.resizeTimeout = setTimeout(() => {
            this.handleResize();
            this.isResizing = false;
        }, this.resizeDebounceTime);
    }

    handleResize() {
        const newWidth = this.container.offsetWidth;
        const previousWidth = this.containerWidth;
        
        if (newWidth !== previousWidth && newWidth > 0) {
            // Save slideshow state BEFORE stopping it
            const wasSlideshow = this.isSlideshow;
            const slideshowDirection = this.slideshowDirection;
            const slideshowInterval = this.slideshowInterval;
            
            // Stop any ongoing animations during resize
            const wasAnimating = this.isAutoAnimating;
            this.stopAllAnimations();
            this.stopSlideshow(); // Stop slideshow on resize
            
            // Update container width
            this.containerWidth = newWidth;
            
            // Recalculate item width based on new container size
            const previousItemWidth = this.itemWidth;
            this.itemWidth = this.calculateItemWidth();
            
            if (this.options.infinite) {
                // Calculate the proportional position before resize
                const relativePosition = (this.currentOffset - this.baseOffset) / previousItemWidth;
                
                // Update visible items count for new container width
                const newVisibleItems = Math.ceil(this.containerWidth / this.itemWidth) + this.visibleItemsOffset;
                
                // Only repopulate if the number of visible items changed significantly
                const itemCountDifference = Math.abs(newVisibleItems - this.visibleItems);
                if (itemCountDifference > 2) {
                    this.visibleItems = newVisibleItems;
                    this.populateTrack();
                    // console.log(`🔄 Repopulated track: ${this.visibleItems} items`);
                } else {
                    this.visibleItems = newVisibleItems;
                }
                
                // Recalculate base offset for new item width
                this.baseOffset = -this.itemWidth * 4;
                
                // Apply the same relative position with new item width
                this.currentOffset = this.baseOffset + (relativePosition * this.itemWidth);
                
            } else {
                // For non-infinite sliders, update boundaries
                const totalWidth = this.originalItems.length * this.itemWidth;
                this.maxOffset = 0; // START position
                this.minOffset = this.containerWidth - totalWidth; // END position
                
                // Calculate relative position and apply it with new dimensions
                const relativePosition = this.currentOffset / previousItemWidth;
                this.currentOffset = relativePosition * this.itemWidth;
                
                // Clamp to new boundaries
                this.currentOffset = this.clampOffset(this.currentOffset);
                this.baseOffset = this.currentOffset;
            }
            
            // Update transform to reflect new position
            this.updateTransform();
            
            // Resume animations after a short delay to allow layout to settle
            setTimeout(() => {
                if (wasSlideshow) {
                    // Restart slideshow from fresh cycle after resize
                    this.startSlideshow(slideshowDirection, slideshowInterval);
                }
                if (wasAnimating && this.shouldResumeAuto) {
                    this.resumeAutoAnimation();
                }
            }, 100);
            
            // console.log(`📏 Resize completed: ${previousWidth}px → ${newWidth}px`);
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
        this.track.addEventListener('mousedown', (e) => {
            if (this.isSlideshow) {
                this.pauseSlideshow();
            }
            this.startDrag(e);
        });
        
        document.addEventListener('mousemove', (e) => this.drag(e));
        document.addEventListener('mouseup', () => {
            this.endDrag();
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
        
        // If there was significant movement, it will trigger momentum/snap which handles slideshow
        // If no significant movement, resume slideshow immediately
        if (Math.abs(velocity) < 0.1) {
            setTimeout(() => {
                if (this.shouldResumeSlideshow && !this.isSlideshow) {
                    this.resumeSlideshow();
                }
            }, 100);
        }
        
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
        
        let targetOffset;
        
        if (!this.options.infinite) {
            // For non-infinite, allow reaching boundaries when close
            const distanceToEnd = this.currentOffset - this.minOffset;
            const distanceToStart = this.maxOffset - this.currentOffset;
            
            if (distanceToEnd < this.itemWidth && distanceToEnd >= 0 && direction < 0) {
                // Moving towards end and close to end - allow reaching actual end
                targetOffset = this.minOffset;
            } else if (distanceToStart < this.itemWidth && distanceToStart >= 0 && direction > 0) {
                // Moving towards start and close to start - allow reaching actual start
                targetOffset = this.maxOffset;
            } else {
                // Normal element-based movement
                const currentElementOffset = this.currentOffset - this.baseOffset;
                const currentElementsMoved = Math.round(currentElementOffset / this.itemWidth);
                
                let targetElementsMoved;
                if (elementsToMove === 0) {
                    targetElementsMoved = currentElementsMoved;
                } else {
                    targetElementsMoved = currentElementsMoved + (elementsToMove * direction);
                }
                
                targetOffset = this.baseOffset + (targetElementsMoved * this.itemWidth);
                targetOffset = this.clampOffset(targetOffset);
            }
        } else {
            // Infinite mode - normal behavior
            const currentElementOffset = this.currentOffset - this.baseOffset;
            const currentElementsMoved = Math.round(currentElementOffset / this.itemWidth);
            
            let targetElementsMoved;
            if (elementsToMove === 0) {
                targetElementsMoved = currentElementsMoved;
            } else {
                targetElementsMoved = currentElementsMoved + (elementsToMove * direction);
            }
            
            targetOffset = this.baseOffset + (targetElementsMoved * this.itemWidth);
        }
        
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
        
        if (!this.options.infinite) {
            const distanceToEnd = this.currentOffset - this.minOffset;
            const distanceToStart = this.maxOffset - this.currentOffset;
            
            // If less than one slide away from boundaries, allow free movement to boundary
            if ((distanceToEnd < this.itemWidth && this.velocity < 0) || 
                (distanceToStart < this.itemWidth && this.velocity > 0)) {
                this.currentOffset = Math.max(this.minOffset, Math.min(this.maxOffset, newOffset));
            } else {
                this.currentOffset = this.clampOffset(newOffset);
            }
        } else {
            this.currentOffset = this.clampOffset(newOffset);
        }
        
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
        if (!this.options.infinite) {
            // For non-infinite sliders, smart boundary handling
            const distanceToEnd = Math.abs(this.currentOffset - this.minOffset);
            const distanceToStart = Math.abs(this.currentOffset - this.maxOffset);
            const snapThreshold = 20; // 20px tolerance
            
            if (distanceToEnd < snapThreshold) {
                // Very close to end - snap to exact end
                this.currentOffset = this.minOffset;
                this.baseOffset = this.currentOffset;
            } else if (distanceToStart < snapThreshold) {
                // Very close to start - snap to exact start
                this.currentOffset = this.maxOffset;
                this.baseOffset = this.currentOffset;
            } else {
                // Check if less than one slide away from boundaries
                const distanceToEndInSlides = (this.currentOffset - this.minOffset) / this.itemWidth;
                const distanceToStartInSlides = (this.maxOffset - this.currentOffset) / this.itemWidth;
                
                if (distanceToEndInSlides < 1.0 || distanceToStartInSlides < 1.0) {
                    // Less than one slide to boundary - don't snap to elements, keep position
                    this.currentOffset = this.clampOffset(this.currentOffset);
                    this.baseOffset = this.currentOffset;
                } else {
                    // More than one slide away - normal element snapping
                    const totalMove = this.currentOffset - this.baseOffset;
                    const elementsMoved = Math.round(totalMove / this.itemWidth);
                    this.baseOffset += elementsMoved * this.itemWidth;
                    this.currentOffset = this.clampOffset(this.baseOffset);
                }
            }
        } else {
            // Infinite mode - normal behavior
            const totalMove = this.currentOffset - this.baseOffset;
            const elementsMoved = Math.round(totalMove / this.itemWidth);
            this.baseOffset += elementsMoved * this.itemWidth;
            this.currentOffset = this.clampOffset(this.baseOffset);
        }
        
        this.updateTransform();
        
        setTimeout(() => {
            this.resumeAutoAnimation();
            // If slideshow should resume, start fresh cycle (reset to 0%)
            if (this.shouldResumeSlideshow && !this.isSlideshow) {
                this.startSlideshow(this.slideshowDirection, this.slideshowInterval);
            }
        }, 100);
    }

    snapToPosition() {
        if (!this.options.infinite) {
            // For non-infinite sliders, smart boundary handling
            const distanceToEnd = Math.abs(this.currentOffset - this.minOffset);
            const distanceToStart = Math.abs(this.currentOffset - this.maxOffset);
            const snapThreshold = 20; // 20px tolerance
            
            let targetOffset;
            
            if (distanceToEnd < snapThreshold) {
                // Very close to end - snap to exact end
                targetOffset = this.minOffset;
                this.baseOffset = targetOffset;
            } else if (distanceToStart < snapThreshold) {
                // Very close to start - snap to exact start
                targetOffset = this.maxOffset;
                this.baseOffset = targetOffset;
            } else {
                // Check if less than one slide away from boundaries
                const distanceToEndInSlides = (this.currentOffset - this.minOffset) / this.itemWidth;
                const distanceToStartInSlides = (this.maxOffset - this.currentOffset) / this.itemWidth;
                
                if (distanceToEndInSlides < 1.0 || distanceToStartInSlides < 1.0) {
                    // Less than one slide to boundary - don't snap to elements, keep position
                    targetOffset = this.clampOffset(this.currentOffset);
                    this.baseOffset = targetOffset;
                } else {
                    // More than one slide away - normal element snapping
                    const totalMove = this.currentOffset - this.baseOffset;
                    const elementsMoved = Math.round(totalMove / this.itemWidth);
                    this.baseOffset += elementsMoved * this.itemWidth;
                    targetOffset = this.clampOffset(this.baseOffset);
                }
            }
            
            this.track.style.transition = 'transform 0.3s ease-out';
            this.currentOffset = targetOffset;
            this.updateTransform();
        } else {
            // Infinite mode - normal behavior
            const totalMove = this.currentOffset - this.baseOffset;
            const elementsMoved = Math.round(totalMove / this.itemWidth);
            
            this.baseOffset += elementsMoved * this.itemWidth;
            this.currentOffset = this.clampOffset(this.baseOffset);
            
            this.track.style.transition = 'transform 0.3s ease-out';
            this.updateTransform();
        }
        
        setTimeout(() => {
            this.track.style.transition = 'none';
            this.resumeAutoAnimation();
            if (this.shouldResumeSlideshow && !this.isSlideshow) {
                this.startSlideshow(this.slideshowDirection, this.slideshowInterval);
            }
        }, 300);
    }

    stopMomentum() {
        this.isMomentumAnimating = false;
        this.velocity = 0;
    }

    // PUBLIC API METHODS
    nextSlide() {
        this.nextSlideWithWrapAround();
    }

    prevSlide() {
        this.prevSlideWithWrapAround();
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

    setWrapAroundAnimation(duration = 500, easing = 'ease-out') {
        this.wrapAroundDuration = Math.max(100, duration); // minimum 100ms
        this.wrapAroundEasing = easing;
    }

    setReadingDirection(direction) {
        if (direction === 'ltr' || direction === 'rtl') {
            this.options.readingDirection = direction;
        }
    }

    getReadingDirection() {
        return this.options.readingDirection;
    }

    // Debug function to see current state
    debugState() {
        return {
            currentOffset: this.currentOffset,
            baseOffset: this.baseOffset,
            minOffset: this.minOffset,
            maxOffset: this.maxOffset,
            itemWidth: this.itemWidth,
            containerWidth: this.containerWidth,
            distanceToEnd: this.currentOffset - this.minOffset,
            distanceToStart: this.maxOffset - this.currentOffset,
            slidesToEnd: (this.currentOffset - this.minOffset) / this.itemWidth,
            slidesToStart: (this.maxOffset - this.currentOffset) / this.itemWidth,
            totalSlides: this.originalItems.length,
            isInfinite: this.options.infinite
        };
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

    // Configure wrap around animation for a specific slider
    setWrapAroundAnimation: (sliderId, duration = 500, easing = 'ease-out') => {
        const slider = window.arcanovSliders ? window.arcanovSliders[sliderId] : null;
        if (slider) {
            slider.setWrapAroundAnimation(duration, easing);
        }
    },

    // Set reading direction for a specific slider
    setReadingDirection: (sliderId, direction) => {
        const slider = window.arcanovSliders ? window.arcanovSliders[sliderId] : null;
        if (slider) {
            slider.setReadingDirection(direction);
        }
    },

    // Get reading direction for a specific slider
    getReadingDirection: (sliderId) => {
        const slider = window.arcanovSliders ? window.arcanovSliders[sliderId] : null;
        return slider ? slider.getReadingDirection() : null;
    },

    debugSlider: (sliderId) => {
        const slider = window.arcanovSliders ? window.arcanovSliders[sliderId] : null;
        if (slider) {
            const state = slider.debugState();
            console.table(state);
            return state;
        }
        return null;
    }
};