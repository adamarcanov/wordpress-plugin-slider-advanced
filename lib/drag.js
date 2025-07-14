const { assign, keys } = Object

import {
    isObject, 
    addEventListener, 
    checkCursor,
    preventEventDefaults, 
    requestAnimationFrame, 
    cancelAnimationFrame,
    mouseWheel,
    elementInWindow
} from './uf-functions.js';

// left: 37, up: 38, right: 39, down: 40,
// spacebar: 32, pageup: 33, pagedown: 34, end: 35, home: 36
var keyboardKeys = {37: 1, 38: 1, 39: 1, 40: 1};

const preventDefault = e => e.preventDefault()

function preventDefaultForScrollKeys(e) {
  if (keys[e.keyCode]) {
    preventDefault(e);
    return false;
  }
}

// modern Chrome requires { passive: false } when adding event
var supportsPassive = false;
try {
  window.addEventListener("test", null, Object.defineProperty({}, 'passive', {
    get: function () { supportsPassive = true; } 
  }));
} catch(e) {}
var wheelOpt = supportsPassive ? { passive: false } : false;

var wheelEvent = 'onwheel' in document.createElement('div') ? 'wheel' : 'mousewheel';

// call this to Disable
const disableScroll = () => {
    window.addEventListener('DOMMouseScroll', preventDefault, false); // older FF
    window.addEventListener(wheelEvent, preventDefault, wheelOpt); // modern desktop
    window.addEventListener('touchmove', preventDefault, wheelOpt); // mobile
    window.addEventListener('keydown', preventDefaultForScrollKeys, false);
}

// call this to Enable
const enableScroll = () => {
    window.removeEventListener('DOMMouseScroll', preventDefault, false);
    window.removeEventListener(wheelEvent, preventDefault, wheelOpt); 
    window.removeEventListener('touchmove', preventDefault, wheelOpt);
    window.removeEventListener('keydown', preventDefaultForScrollKeys, false);
}

class Drag {
    constructor(props) {
        if ( !props.element ) return
        
        this.props = props
        this.props.parent = props.element.parentNode
        this.props.children = [...props.element.children].map( elem => elem )

        if ( this.props.infinite ) this.props.borders = false

        this.setState = this.setState.bind(this)
        this.updateState = this.updateState.bind(this)
        this.init = this.init.bind(this)
        this.render = this.render.bind(this)
        this.fillElements = this.fillElements.bind(this)
        this.focusElement = this.focusElement.bind(this)
        this.focusOutElement = this.focusOutElement.bind(this)
        this.onTouchStart = this.onTouchStart.bind(this)
        this.onTouchMove = this.onTouchMove.bind(this)
        this.onTouchEnd = this.onTouchEnd.bind(this)
        this.onWheel = this.onWheel.bind(this)

        this.checkScrollPosition = this.checkScrollPosition.bind(this)

        this.blockClickReset = this.blockClickReset.bind(this)
        this.blockClickOnMove = this.blockClickOnMove.bind(this)

        this.setTransition = this.setTransition.bind(this)
        this.setAnimation = this.setAnimation.bind(this)
        this.addMovementCorrection = this.addMovementCorrection.bind(this)

        this.runChildrenSizing = this.runChildrenSizing.bind(this)

        const { vectors, startPosition, children, element, parent } = this.props
        
        const childrenSizes = children.map( child => { return { x: child.offsetWidth, y: child.offsetHeight } } )
        
        const coreChildrenSize = { x: undefined, y: undefined, z: undefined }
        vectors.map( v => coreChildrenSize[v] = childrenSizes.reduce( (sum, elem) => sum + elem[v], 0 ) )

        this.state = {
            draggingReady: true,
            dragstart: undefined,
            cursorStartPosition: undefined,
            lastPoint: undefined,
            lastTime: undefined,
            moveTime: undefined,
            cursorMovePosition: undefined,
            moving: undefined,
            averangeSpeed: undefined,
            direction: undefined,
            parentSize: { x: parent.offsetWidth, y: parent.offsetHeight },
            elementSize: { x: element.offsetWidth, y: element.offsetHeight },
            lastElementSize: { x: element.offsetWidth, y: element.offsetHeight },
            childrenSizes: childrenSizes,
            coreChildrenSize: coreChildrenSize,
            defaultElementPosition: { x: props.element.offsetLeft, y: props.element.offsetTop, z: 0 },
            elementTranslatePosition: { x: startPosition && startPosition.x || 0, y: startPosition && startPosition.y || 0, z: startPosition && startPosition.z || 0 },
            touchEndPosition: { x: 0, y: 0, z: 0 },
            timeOut: undefined,
            animationTimeOut: undefined,
            moveTimeOut: undefined,
            lastTouchMoves: undefined,
            vectorsLength: vectors.length,
            undefinedMoveVectorDetected: false,
            undefinedMoveVectorDetectedOnce: false,
            movingStop: undefined,
            v0: { x: 0, y: 0, z: 0 },
            t: { x: undefined, y: undefined, z: undefined },
            S: { x: 0, y: 0, z: 0 },
            animationGoalPosition: { x: 0, y: 0, z: 0 },
            clonedElements: { x: [], y: [], z: [] },
            fillElementsCount: { x: 0, y: 0, z: 0 },
            movingDetected: false,
            clickDetecting: false,
            lastWindowSize: { x: window.innerWidth, y: window.innerHeight, z: 0 }
        }

        this.easing = (x) => { return 1 - Math.pow( x, 3 ) }

        this.init()
    }

    setState(props) {
        assign(this.state, props);
        this.render(this.cb)
    }

    updateState(props) {
        assign(this.state, props);
    }

    init() {
        const { 
            element, 
            navElements,
            syncElement, 
            syncElements, 
            parent, 
            vectors, 
            infinite, 
            children, 
            onClickAddActiveToChild,
            startPosition, 
            moveIfParentSmaller, 
            animating 
        } = this.props

        this.checkScrollPosition()
        addEventListener(window,    'scroll',       this.checkScrollPosition,   false);

        addEventListener(element,   'mousedown',    this.focusElement,          false);
        addEventListener(element,   'mouseenter',   this.focusElement,          false);
        addEventListener(element,   'touchstart',   this.focusElement,          false);
        addEventListener(element,   'mouseleave',   this.focusOutElement,       false);
        addEventListener(element,   'touchend',     this.focusOutElement,       false);

        addEventListener(element,   'mousedown',    this.onTouchStart,          false);
        addEventListener(element,   'touchstart',   this.onTouchStart,          false);
        addEventListener(document,  'mousemove',    this.onTouchMove,           false);
        addEventListener(document,  'touchmove',    this.onTouchMove,           false);
        addEventListener(document,  'touchend',     this.onTouchEnd,            false);
        addEventListener(document,  'mouseup',      this.onTouchEnd,            false);

        addEventListener(element,   'touchstart',   this.blockClickReset,       false);
        addEventListener(document,  'touchmove',    this.blockClickOnMove,      false);
        addEventListener(element,   'mousedown',    this.blockClickReset,       false);
        addEventListener(document,  'mousemove',    this.blockClickOnMove,      false);

        addEventListener(document,  mouseWheel,     this.onWheel,               false);

        if ( children.length > 0 ) {
            if ( onClickAddActiveToChild ) {
                children.map( ( child, i ) => child.onclick = e => {
                    
                    if ( !this.state.movingDetected ) {
                        children.map( (each, index) => {
                            each.className = 'active'.removeFrom(each.className)

                            let syncChildren = undefined
                            if ( syncElement && syncElement.children ) syncChildren = syncElement.children

                            if ( syncChildren ) syncChildren[index] && syncChildren[index].rmClass('active')
                            if ( i === index ) {
                                each.className = 'active'.concatString(child.className)
                                if ( syncChildren ) syncChildren[index] && syncChildren[index].addClass('active')
                            }

                            if ( syncElements ) {
                                // each.rmClass('active')
                                document.querySelectorAll(`[data-section='${each.getAttribute('for')}']`).forEach( section => section.rmClass('active') )

                                if ( i === index ) {
                                    each.addClass('active');

                                    document.querySelectorAll(`[data-section='${each.getAttribute('for')}']`).forEach( section => section.addClass('active') )
                                }
                            }
                        })
                    }
                })
            } else {
                // block link clicking on moving
                children.map( child => child.onclick = e => {
                    this.state.movingDetected && preventEventDefaults(e) // shorter version without {} does not work.. 
                })
            }

            
            // NAVIGATION ELEMENTS
            if ( navElements && navElements.length > 0 ) {
                const moveSliderAfterClick = (e, navElement) => {
                    const frames = 20
                    const direction = { x: 0, y: 0, z: 0 }
                    const position = this.state.elementTranslatePosition

                    const S = this.state.childrenSizes[0]
                    // console.log( this.state.parentSize )
                    // console.log( this.state.childrenSizes[0] )
                    // console.log( this.state.coreChildrenSize )


                    // direction 1
                    if ( navElement.classList.contains('off-slider__navigation--next') ) {
                        const animationMoves = []

                        let currentMove = { x: 0, y: 0, z: 0 }, 
                            stepValue = { x: 0, y: 0, z: 0 };

                        // generating animationMoves
                        vectors.map( v => {
                            direction[v] = 1

                             for (let currentFrame = 1; currentFrame <= frames; currentFrame++) {
                                stepValue[v] = Math.floor( S[v] / frames )
                                currentMove[v] = Math.floor(stepValue[v] / frames * (frames - currentFrame));
                                position[v] = position[v] - currentMove[v]

                                animationMoves.push( assign({}, position) )
                            }
                        })

                        this.setState({ direction, animationGoalPosition: animationMoves[frames - 1] }) // required set/reset
                        this.addMovementCorrection(animationMoves)
                    }

                    // direction -1
                    if ( navElement.classList.contains('off-slider__navigation--prev') ) {
                        const animationMoves = []

                        let currentMove = { x: 0, y: 0, z: 0 }, 
                            stepValue = { x: 0, y: 0, z: 0 };

                        // generating animationMoves
                        vectors.map( v => {
                            direction[v] = -1

                            for (let currentFrame = 1; currentFrame <= frames; currentFrame++) {
                                stepValue[v] = Math.floor( S[v] / frames )
                                currentMove[v] = Math.floor(stepValue[v] / frames * (frames - currentFrame));
                                position[v] = position[v] + currentMove[v]

                                animationMoves.push( assign({}, position) )
                            }
                        })

                        this.setState({ direction, animationGoalPosition: animationMoves[frames - 1] }) // required set/reset
                        this.addMovementCorrection(animationMoves)
                    }
                };

                [...navElements].map( navElement => navElement.onclick = e => moveSliderAfterClick(e, navElement) )
            }

            // save original pointer events on links
            const links = element.querySelectorAll('a');
            links.forEach(link => link.setAttribute('data-original-pointer-events', link.style.pointerEvents || ''));  
        }

        const onResizeEvents = e => {
            const { coreChildrenSize, elementTranslatePosition } = this.state

            this.setState({ 
                parentSize: { x: parent.offsetWidth, y: parent.offsetHeight, z: 0 } 
            })

            // detect sizes from children
            this.setState({ 
                childrenSizes: this.props.children.map( child => ({ x: child.offset().width, y: child.offset().height }) ),
                coreChildrenSize
            })
            vectors.map( v => coreChildrenSize[v] = this.state.childrenSizes.reduce( (sum, elem) => sum + elem[v], 0 ) )
            
            // add sizing to children
            this.runChildrenSizing()


            // generate cloned children to fill white space
            if ( infinite ) this.fillElements(elementTranslatePosition) // generate cloned elements on end and overwrite all


            // set row size
            element.style.width = null 
            element.style.height = null

            const collectSizes = { x: undefined, y: undefined }
            
            vectors.map( v => {
                // without clones
                collectSizes[v] = this.state.childrenSizes.reduce( (sum, elem) => sum + elem[v] + 2, 0 ) // + 2 cuz on ctrl + - bugs
                
                // size with clones
                if ( this.state.fillElementsCount[v] ) collectSizes[v] = collectSizes[v] * (this.state.fillElementsCount[v] + 1)
            })
            if ( collectSizes['x'] ) element.style.width = collectSizes['x'] + 'px'
            if ( collectSizes['y'] ) element.style.height = collectSizes['y'] + 'px'
                
            this.setState({ elementSize: collectSizes })

            
            // move row if parent smaller
            if ( moveIfParentSmaller ) {
                const { elementSize, parentSize } = this.state

                parent.rmClass('has-movable')
                vectors.forEach( v => elementSize[v] > parentSize[v] && parent.addClass('has-movable') )
            }
        }

        const loadEvents = () => {
            setTimeout( () => {
                const { elementSize, parentSize, defaultElementPosition, elementTranslatePosition } = this.state
                onResizeEvents()

                // onload check start, end
                vectors.forEach( v => {
                    // 1/end
                    if ( parentSize[v] >= elementTranslatePosition[v] + elementSize[v] + defaultElementPosition[v] ) parent.addClass(`${v}-end`)
                    // 0/start
                    if ( elementTranslatePosition[v] >= -defaultElementPosition[v] ) parent.addClass(`${v}-start`)
                })

                if ( moveIfParentSmaller )
                    element.setProperty('transform', `translate3d(${elementSize['x'] ? 0 : elementSize['x'] <= parentSize['x'] + 1 ? 0 : elementTranslatePosition['x']}px, ${elementSize['y'] ? 0 : elementSize['y'] <= parentSize['y'] + 1 ? 0 : elementTranslatePosition['y']}px, ${elementSize['z'] ? 0 : elementSize['z'] <= parentSize['z'] + 1 ? 0 : elementTranslatePosition['z']}px)`)

                animating && isObject(animating) && this.setAnimation(animating)

                element.addClass('loaded')
            }, 300)
        }

        loadEvents()
        addEventListener(window, 'resize', e => onResizeEvents(), false)
    }

    runChildrenSizing() {
        const { vectors, element, parent, children, infinite } = this.props
        const { elementSize, lastElementSize, childrenSizes, coreChildrenSize, parentSize, elementTranslatePosition } = this.state

        const collectSizes = { x: undefined, y: undefined }
        const dataStyle = parent.getAttribute('data-style') ? JSON.parse( parent.getAttribute('data-style') ) : {}

        vectors.map( v => {
            // detect if parent smaller than slide
            let parentSmaller;
            if ( v == 'x' )
                if ( dataStyle.minWidth && parentSize[v] < parseInt(dataStyle.minWidth) ) parentSmaller = true
            if ( v == 'y' )
                if ( dataStyle.minHeight && parentSize[v] < parseInt(dataStyle.minHeight) ) parentSmaller = true

            // core children => each slide
            children.map( slide => {
                // const child = slide.children[0]
                const child = slide

                // resize elements 'x' if parent smaller than slide
                if ( v == 'x' && dataStyle.width ) {
                    if ( !parentSmaller ) {
                        child.style.width = dataStyle.width
                    } else {
                        child.style.minWidth = parentSize[v] + 'px'
                        child.style.width = parentSize[v] + 'px'
                    }
                }
                
                // resize elements 'y' if parent smaller than slide
                if ( v == 'y' && dataStyle.height ) {
                    if ( !parentSmaller ) {
                        child.style.height = dataStyle.height
                    } else {
                        child.style.minHeight = parentSize[v] + 'px'
                        child.style.height = parentSize[v] + 'px'
                    }
                }
            })
            
            // collectSizes[v] = children[0].children[0].offsetWidth // child of slide
            collectSizes[v] = children[0].offsetWidth // child of slide
            coreChildrenSize[v] = this.state.childrenSizes.reduce( (sum, elem) => sum + collectSizes[v], 0 )
        })

        // correction of slider position on resize
        const animationMoves = [{ x: 0, y: 0, z: 0 }]
        vectors.map( v => {
            animationMoves.map( animationMove => animationMove[v] = elementTranslatePosition[v] )
            
            if ( elementSize['x'] - lastElementSize['x'] !== 0 )
                this.addMovementCorrection(animationMoves) // use if slider width is changing
        })

        // set sizes
        this.setState({ 
            childrenSizes: childrenSizes.map( childrenSize => collectSizes ),
            coreChildrenSize,
            lastWindowSize: JSON.stringify(this.state.lastWindowSize) === JSON.stringify({ x: window.innerWidth, y: window.innerHeight, z: 0 }) ? this.state.lastWindowSize : { x: window.innerWidth, y: window.innerHeight, z: 0 }, // defined again after all actions
            lastElementSize: elementSize // defined again after all actions
        })
    }

    checkScrollPosition() {
        const { animating, vectors } = this.props
        const { animationTimeOut } = this.state

        animationTimeOut && cancelAnimationFrame(animationTimeOut)
        elementInWindow(this.props.element) && animating && isObject(animating) && this.setAnimation(animating)
    } 

    blockClickReset() { 
        this.setState({ movingDetected: false })
        setTimeout( () => this.setState({ clickDetecting: true }), 50)
    }

    blockClickOnMove() { 
        if (this.state.clickDetecting) this.setState({ movingDetected: true, clickDetecting: false })
    }

    fillElements(position) {
        const { element, children, vectors } = this.props
        const { parentSize, coreChildrenSize } = this.state
    
        const setClonedElements = { x: [], y: [], z: [] }
        const count = { x: undefined, y: undefined, z: undefined }
            
        vectors.map( v => {
            count[v] = Math.abs( Math.ceil( (parentSize[v] + position[v]) / coreChildrenSize[v] ) + Math.ceil( (parentSize[v] - position[v]) / coreChildrenSize[v] ) ) + 1
    
            const renderMultipled = ( amount, multipled ) => {
                amount = amount - 1
                if ( amount > 0 ) {
                    multipled = multipled.concat(children)
                    return renderMultipled( amount, multipled )
                } else {
                    return multipled
                }
            }
            
            setClonedElements[v] = renderMultipled( count[v], children )
            this.setState({ clonedElements: setClonedElements, fillElementsCount: count })
            
            element.innerHTML = ''
            
            // ✅ DODAJ ORYGINAŁY z oznaczeniem
            children.map( (child, index) => {
                child.setAttribute('data-original-index', index);
                child.removeAttribute('key'); // Usuń key z oryginałów
                element.appendChild(child);
            })
            
            // ✅ DODAJ KLONY z ulepszonym systemem
            this.state.clonedElements[v].map( ( child, index ) => {
                const cloned = document.createElement('div');
                [ ...child.children ].forEach( child => cloned.innerHTML = child.outerHTML );
                [ ...child.attributes ].map( attribute => cloned.setAttribute( attribute.name, attribute.value ) );
                
                // ✅ ENHANCED CLONE TRACKING
                const originalIndex = index % children.length;
                const cloneGeneration = Math.floor(index / children.length) + 1; // Start from 1
                
                cloned.setAttribute('data-original-index', originalIndex);
                cloned.setAttribute('data-clone-generation', cloneGeneration);
                cloned.setAttribute('data-is-clone', 'true');
                cloned.setAttribute('key', `clone-${originalIndex}-${cloneGeneration}`); // Opisowy key
                
                element.appendChild(cloned) 
            })
        })
    }

    focusElement() {
        this.props.element.addAttr('active_drag', true)
    }

    focusOutElement() {
        this.props.element.rmAttr('active_drag')
    }

    setTransition(animationMoves) {
        const { element, infinite, vectors, animating } = this.props
        const { coreChildrenSize } = this.state

        let i = 0,
            position = animationMoves[i],
            frames = animationMoves.length;

        const animate = () => {
            if (i < frames) {
                position = animationMoves[i]
                if ( infinite ) vectors.map( v => position[v] = position[v] % coreChildrenSize[v] - coreChildrenSize[v] )
                i++
            } else {
                animating && isObject(animating) && this.setAnimation(animating) // start when breaking is finished
                return // end animation
            }

            element.setProperty('transform', `translate3d(${position['x'] || 0}px, ${position['y'] || 0}px, ${position['z'] || 0}px)`)
            
            this.setState({ 
                elementTranslatePosition: position, 
                timeOut: requestAnimationFrame(animate)
            })
        }

        animate();
    }

    addMovementCorrection(animationMoves) {
        const { vectors, parent, moveIfParentSmaller, borders, infinite } = this.props
        const { parentSize, elementSize, coreChildrenSize, moveTimeOut, animationTimeOut, lastWindowSize, defaultElementPosition } = this.state
        const frames = animationMoves.length
        
        if (moveTimeOut) cancelAnimationFrame(moveTimeOut)
        if (animationTimeOut)  cancelAnimationFrame(animationTimeOut)

        // set direction of available vectors, direction is set when moving or on window resize
        const windowDiff = { x: window.innerWidth - lastWindowSize['x'], y: window.innerHeight - lastWindowSize['y'], z: 0 }
        const directionBase = { x: 0, y: 0, z: 0 }
        vectors.map( v => {
            if ( windowDiff[v] > 0 ) {
                directionBase[v] = 1
            } else {
                directionBase[v] = -1
            } 
        })
        const direction = !this.state.direction ? directionBase : this.state.direction

        let touchBorder = 0;
        
        // if STEPS, make movements correction
        if ( this.props.steps ) {
            vectors.map( v => {
                const childrenEdgePositions = this.state.childrenSizes.map( ( childSize, index ) => -childSize[v] * (index + 1) - coreChildrenSize[v] )
                const childrenEdgePositionsLength = childrenEdgePositions.length
                const zero = -coreChildrenSize[v]
                const max = childrenEdgePositions[childrenEdgePositionsLength - 1]

                let animationGoal = this.state.animationGoalPosition[v] % coreChildrenSize[v] - coreChildrenSize[v]
                // moving to from left to right animationGoal is going under "zero"
                if ( animationGoal >= zero ) animationGoal = animationGoal - coreChildrenSize[v]

                let getChildGoalHookIndex = parseInt(
                    childrenEdgePositions
                        .map( ( childEdge, index ) => {
                            if ( 
                                index === 0 && animationGoal >= childEdge && animationGoal < zero
                                || index === childrenEdgePositionsLength - 1 && animationGoal < childrenEdgePositions[index - 1] && animationGoal >= max
                                || animationGoal >= childEdge && animationGoal < childrenEdgePositions[index - 1]
                            )
                                return String(index)
                        })
                        .filter( pos => pos )
                )
                
                if ( direction[v] == -1 ) getChildGoalHookIndex = getChildGoalHookIndex > 0 ? getChildGoalHookIndex - 1 : -1

                // console.log('hook index:', getChildGoalHookIndex, direction)

                // // bug between zero and childrenEdgePositions[0] on direction[v] == -1 => fixed here // max value must change into min
                const childGoalHookPosition = getChildGoalHookIndex > -1 ? childrenEdgePositions[getChildGoalHookIndex] : zero

                // here this.props.borders

                const amountOfMissingPixelsInAnimation = direction[v] > -1 ? Math.abs(childGoalHookPosition - animationGoal) : Math.abs(animationGoal - childGoalHookPosition)
                const valueOfEachAnimationStepExtend = amountOfMissingPixelsInAnimation / frames

                animationMoves = animationMoves.map( ( move, index ) => {

                    if ( direction[v] == -1 ) {
                        move[v] = move[v] + (valueOfEachAnimationStepExtend * (index + 1))
                    } else {
                        move[v] = move[v] - (valueOfEachAnimationStepExtend * (index + 1))
                    }

                    // INCLUDING SIDE BORDERS
                    if ( borders ) {
                        if (moveIfParentSmaller && elementSize[v] <= parentSize[v] + 1) {
                            move[v] = 0
                        } else {
                            if ( elementSize[v] < parentSize[v] ) {
                                // start
                                if ( move[v] <= -defaultElementPosition[v] ) {
                                    move[v] = - defaultElementPosition[v]
                                    // touchBorder++
                                }
                                // end
                                if ( parentSize[v] < move[v] + elementSize[v] +  defaultElementPosition[v] ) {
                                    move[v] = parentSize[v] - elementSize[v] - defaultElementPosition[v]
                                    // touchBorder++
                                }
                            } else {
                                // 1/end
                                if ( parentSize[v] >= move[v] + elementSize[v] + defaultElementPosition[v] ) {
                                    move[v] = - (elementSize[v] - parentSize[v] + defaultElementPosition[v])
                                    // touchBorder++
        
                                    parent.addClass(`${v}-end`)
                                }
                                // 0/start
                                if ( move[v] >= -defaultElementPosition[v] ) {
                                    move[v] = - defaultElementPosition[v]
                                    // touchBorder++
        
                                    parent.addClass(`${v}-start`)
                                }
                            }
        
                            // if ( touchBorder == vectorsLength ) currentFrame = frames + 1
                        }
                    }
                    
                    return move
                })
            })

            this.setState({ animationGoalPosition: animationMoves[frames - 1] })
        }

        this.setState({ direction: undefined }) // reset direction, needed on window resize for addMovementCorrection
        this.setTransition(animationMoves)
    }

    setAnimation(animating) {
        const { element, infinite, vectors } = this.props
        const { animationTimeOut } = this.state

        animationTimeOut && cancelAnimationFrame(animationTimeOut)

        if (!animating || !infinite) return

        const animate = e => {
            const { elementTranslatePosition, coreChildrenSize } = this.state

            const position = elementTranslatePosition

            vectors.map( v => {
                position[v] = position[v] - animating[v]
                if ( infinite ) position[v] = position[v] % coreChildrenSize[v] - coreChildrenSize[v]
            })

            element.setProperty('transform', `translate3d(${position['x'] || 0}px, ${position['y'] || 0}px, ${position['z'] || 0}px)`) // change to this

            this.setState({ 
                elementTranslatePosition: position, 
                animationTimeOut: requestAnimationFrame(animate)
            })
        }
        animate()
    }

    onWheel(e) {
        const { element } = this.props
        e = e || window.event;

        if ( element.contains( e.target ) ) {
            let delta = 0

            // chrome
            if (e.wheelDelta) {
                if (0 < Math.abs(e.wheelDeltaX)) {
                    delta = e.wheelDeltaX;
                } else if (0 < Math.abs(e.wheelDeltaY)) {
                    delta = e.wheelDeltaY;
                }
            }

            // firefox
            if (e.detail) {
                if (e.axis == 1) {
                    delta = e.detail * -1;
                } else if (e.axis == 2) {
                    delta = e.detail * -1;
                }
            }

            // if (useAction) {
            //     useAction = false;
            //     setTimeout( e => useAction = true, 500);

            //     if (delta < 0) // _moveForwards();
            //     if (delta > 0) // _moveBackwards();
            // }
        }
    }

    onTouchStart(e) {
        const { moveElement, element, parent } = this.props
        const { draggingReady, timeOut, animationTimeOut } = this.state

        if ( !moveElement || !draggingReady || !element.hasAttr('active_drag') ) return

        if (e.type.indexOf('mouse') > -1) preventEventDefaults(e)

        // run vector detector here
        // after run touchmove events
            
        timeOut && cancelAnimationFrame(timeOut) // reset touchend animations
        animationTimeOut && cancelAnimationFrame(animationTimeOut) // stop animations on

        this.setState({ 
            dragstart: true,
            lastTime: { x: Date.now(), y: Date.now() },
            moveTime: { x: 0, y: 0, z: 0 },
            cursorStartPosition: checkCursor(e), 
            cursorMovePosition: checkCursor(e),
            lastPoint: checkCursor(e),
            moving: { x: 0, y: 0, z: 0 },
            averangeSpeed: 0,
            direction: { x: 0, y: 0, z: 0 },
            lastTouchMoves: [],
            defaultElementPosition: { x: element.offsetLeft, y: element.offsetTop, z: 0 },
            parentSize: { x: parent.offsetWidth, y: parent.offsetHeight, z: 0 },
            elementSize: { x: element.offsetWidth, y: element.offsetHeight, z: 0 },
            undefinedMoveVectorDetected: false,
            undefinedMoveVectorDetectedOnce: false
        })
    }

    onTouchMove(e) {
        if ( !this.state.dragstart || this.state.undefinedMoveVectorDetected ) return

        const { element, vectors, borders, infinite, moveIfParentSmaller } = this.props
        const { 
            lastTime, 
            moveTime, 
            lastPoint, 
            direction, 
            parentSize,
            elementSize,
            defaultElementPosition, 
            elementTranslatePosition,
            lastTouchMoves,
            vectorsLength,
            moving,
            animationTimeOut,
            moveTimeOut,
            coreChildrenSize
        } = this.state


        let cursorPos = checkCursor(e),
            position = { x: 0, y: 0, z: 0 };


        // detect if moving with undedefined vectors
        if ( !this.state.undefinedMoveVectorDetectedOnce ) {
            this.updateState({ undefinedMoveVectorDetectedOnce: true })

            const allVectors = {};
            ['x', 'y'].map( v => allVectors[v] = { index: vectors.indexOf(v), value: Math.abs(this.state.cursorStartPosition[v] - cursorPos[v]) } )
            const maxVectorValue = Math.max( ...keys(allVectors).map( v => allVectors[v].value ) )
            const vectorsToMove = keys(allVectors).filter( v => allVectors[v].index > -1 && allVectors[v].value >= maxVectorValue )
            
            if ( vectorsToMove.length === 0 ) {
                this.updateState({ undefinedMoveVectorDetected: true })
                return
            } else {
                // disable pointer events on links
                const links = element.querySelectorAll('a');
                links.forEach( link => {
                    if ( link.getAttribute('data-original-pointer-events') !== undefined ) {
                        link.style.pointerEvents = 'none'
                    }
                });
            }
        }
        // end detect


        // ondrag disable scroll
        disableScroll()


        vectors.map( v => {
            moveTime[v] = Date.now() - lastTime[v]

            moving[v] = cursorPos[v] - lastPoint[v]
            moving[v] < 0 ? direction[v] = 1 : moving[v] > 0 ? direction[v] = -1 : direction[v] = 0

            lastTime[v] = Date.now()
            lastPoint[v] = cursorPos[v]
        })

        moveTimeOut && cancelAnimationFrame(moveTimeOut) // reset
        animationTimeOut && cancelAnimationFrame(animationTimeOut) // animation reset (scroll + touch on mobile multipling animation event)

        this.setState({ 
            movingStop: true,
            cursorMovePosition: cursorPos,
            moveTime, moving, lastTime, lastPoint
        })

        let movingDiagonal = 0;
        switch(vectorsLength) {
            case 1 :
                movingDiagonal = Math.floor( moving[ vectors[0] ] )
            break;
            case 2 :
                movingDiagonal = Math.floor( Math.sqrt( Math.pow( Math.floor(moving[ vectors[0] ]), 2 ) + Math.pow( Math.floor(moving[ vectors[1] ]), 2 ) ) ) // a2 + b2 = c2
            break;
            // case 3 :
            //     // xy a2 + b2 = c2 than xz a2 + b2 = c2 than xyz Math.sqrt( c2 ) * 2 + Math.sqrt( c2 ) * 2 = d2
            // break;
        }

        // detecting speed
        const animate = () => {
            lastTouchMoves.push(movingDiagonal)
            if ( lastTouchMoves.length > 3) lastTouchMoves.shift()
            let averangeSpeedLocal = 0;
            lastTouchMoves.map( val => { averangeSpeedLocal = averangeSpeedLocal + val })
            this.setState({ averangeSpeed: Math.abs(averangeSpeedLocal) / 3 })

            if ( this.state.averangeSpeed < 1 ) this.setState({ movingStop: true })

            if (this.state.movingStop) {
                return
            } else {
                this.setState({ moveTimeOut: requestAnimationFrame(animate) })
            }
        }
        if (this.state.movingStop) {
            this.setState({ movingStop: false })
            animate(0)
        }
        
        // touch moving
        vectors.map( v => {
            position[v] = elementTranslatePosition[v] + ( cursorPos[v] - this.state.cursorStartPosition[v] )
            
            if ( borders ) {
                if ( elementSize[v] < parentSize[v] ) {
                    // 0/start border
                    if ( parentSize[v] < position[v] + elementSize[v] + defaultElementPosition[v] ) position[v] = parentSize[v] - elementSize[v] - defaultElementPosition[v]
                    // 1/end border
                    if ( position[v] <= -defaultElementPosition[v] ) position[v] = - defaultElementPosition[v]
                } else {
                    // 0/start border
                    if ( position[v] >= -defaultElementPosition[v] )  position[v] = - defaultElementPosition[v]
                    // 1/end border
                    if ( parentSize[v] >= position[v] + elementSize[v] + defaultElementPosition[v] ) position[v] = - (elementSize[v] - parentSize[v] + defaultElementPosition[v])
                }
            }
        })
        
        if (moveIfParentSmaller) vectors.map( v => elementSize[v] <= parentSize[v] + 1 ? position[v] = 0 : '' )
        if ( infinite ) vectors.map( v => position[v] = position[v] % coreChildrenSize[v] - coreChildrenSize[v] )
        element.setProperty('transform', `translate3d(${position['x'] || 0}px, ${position['y'] || 0}px, ${position['z'] || 0}px)`)
    }

    onTouchEnd(e) {
        const { element, parent, children, vectors, friction, minimumSpeed, movingAccelerate, breaking, borders, infinite, moveIfParentSmaller, animating } = this.props
        const { 
            dragstart, 
            moving, 
            averangeSpeed, 
            moveTime, 
            elementTranslatePosition, 
            cursorMovePosition, 
            cursorStartPosition, 
            moveTimeOut, 
            vectorsLength,
            
            coreChildrenSize,
            
            direction,
            defaultElementPosition,
            parentSize, 
            elementSize,
            clonedElements,
            v0, S, t 
        } = this.state

        if ( dragstart ) {

            if (this.state.movingDetected) {                
                // Re-enable pointer events on links
                const links = this.props.element.querySelectorAll('a');
                setTimeout(() => {
                    links.forEach(link => {
                        link.style.pointerEvents = link.getAttribute('data-original-pointer-events') || '';
                    });
                    this.setState({ movingDetected: false });
                }, 10); // Adjust timeout as needed
            }

            enableScroll();

            if (moveTimeOut) cancelAnimationFrame(moveTimeOut)

            let endPosition = { x: 0, y: 0, z: 0 };

            vectors.map( v => {
                endPosition[v] = elementTranslatePosition[v] + ( cursorMovePosition[v] - cursorStartPosition[v] )
                if ( !(averangeSpeed === 0 || moveTime[v] === 0) ) {
                    v0[v] = Math.floor( Math.abs( averangeSpeed / moveTime[v] ) * 1000 ) * (movingAccelerate ? movingAccelerate : 1)
                    if ( minimumSpeed && v0[v] < minimumSpeed ) v0[v] = minimumSpeed // for smooth move on minimal speed

                    t[v] = v0[v] / friction
                    S[v] = Math.floor( ( (friction * Math.pow(t[v], 2) ) / 2) / 1000 )
                }
            })

            this.setState({ 
                dragstart: false,
                elementTranslatePosition: endPosition,
                touchEndPosition: endPosition,
                v0, S, t
            })

            let currentMove = { x: 0, y: 0, z: 0 }, 
                stepValue = { x: 0, y: 0, z: 0 }, 
                position = { x: 0, y: 0, z: 0 },
                frames = 0;

            let timeAverage = 0;

            switch(vectorsLength) {
                case 1 :
                    timeAverage = Math.floor( t[ vectors[0] ] )
                break;
                case 2 :
                    timeAverage = Math.floor( Math.sqrt( Math.pow( Math.floor(t[ vectors[0] ]), 2 ) + Math.pow( Math.floor(t[ vectors[1] ]), 2 ) ) ) // a2 + b2 = c2
                break;
                // case 3 :
                //     // xy a2 + b2 = c2 than xz a2 + b2 = c2 than xyz Math.sqrt( c2 ) * 2 + Math.sqrt( c2 ) * 2 = d2
                // break;
            }

            vectors.map( v => {
                frames = Math.floor( timeAverage * 60 * .001 ) // time in ms / 1000 * fps
                stepValue[v] = Math.floor( S[v] / frames )
                position[v] = this.state.elementTranslatePosition[v]

                parent.rmClass(`${v}-start ${v}-end`)
            })

            let animationMoves = new Array();

            for (let currentFrame = 1; currentFrame <= frames; currentFrame++) {
                let touchBorder = 0;

                vectors.map( v => {
                    if (moveIfParentSmaller && elementSize[v] <= parentSize[v] + 1) {
                        position[v] = 0

                    } else {

                        currentMove[v] = Math.floor(stepValue[v] / frames * (frames - currentFrame));

                        if ( direction[v] === -1 ) position[v] = position[v] + currentMove[v]
                        if ( direction[v] === 1 ) position[v] = position[v] - currentMove[v]

                        if ( borders ) {
                            if ( elementSize[v] < parentSize[v] ) {
                                // start
                                if ( position[v] <= -defaultElementPosition[v] ) {
                                    position[v] = - defaultElementPosition[v]
                                    touchBorder++
                                }
                                // end
                                if ( parentSize[v] < position[v] + elementSize[v] +  defaultElementPosition[v] ) {
                                    position[v] = parentSize[v] - elementSize[v] - defaultElementPosition[v]
                                    touchBorder++
                                }
                            } else {
                                // 1/end
                                if ( parentSize[v] >= position[v] + elementSize[v] + defaultElementPosition[v] ) {
                                    position[v] = - (elementSize[v] - parentSize[v] + defaultElementPosition[v])
                                    touchBorder++

                                    parent.addClass(`${v}-end`)
                                }
                                // 0/start
                                if ( position[v] >= -defaultElementPosition[v] ) {
                                    position[v] = - defaultElementPosition[v]
                                    touchBorder++

                                    parent.addClass(`${v}-start`)
                                }
                            }

                            if ( touchBorder == vectorsLength ) currentFrame = frames + 1
                        }
                    }
                })

                if ( breaking ) animationMoves.push( assign({}, position) )
            }
            
            this.setState({ animationGoalPosition: position })
            
            if ( breaking ) {
                this.addMovementCorrection(animationMoves)
            } else {
                animating && isObject(animating) && this.setAnimation(animating)
            }

            this.setState({ direction: undefined }) // reset direction, needed on window resize for addMovementCorrection
        }
    }

    render(cb) {
        if (!cb || !this.props || !this.props.element ) return
        this.cb = cb
        cb(this)
    }
}

export default Drag