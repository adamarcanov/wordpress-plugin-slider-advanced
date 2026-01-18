import { parse, registerBlockType } from '@wordpress/blocks';
import { useBlockProps, useInnerBlocksProps, InspectorControls, HeightControl } from '@wordpress/block-editor';
import { PanelBody, Button, TextControl, CheckboxControl, RangeControl, SelectControl, __experimentalInputControl as InputControl } from '@wordpress/components';  
import { __ } from '@wordpress/i18n';
import { select, dispatch } from '@wordpress/data';
import { useEffect } from '@wordpress/element';

const { keys } = Object

import { icoSlider } from '../../misc/icons.jsx'

import './style.scss';
import './admin.scss';

import metadata from './block.json'

// Funkcja sprawdzająca czy slider ID już istnieje w edytorze
const checkForDuplicateSliderIds = (currentClientId, currentSliderId) => {
    const { getBlocks } = select('core/block-editor');
    const allBlocks = getBlocks();
    
    const findSlidersRecursively = (blocks) => {
        let sliders = [];
        blocks.forEach(block => {
            if (block.name === 'arcanov/slider' && block.clientId !== currentClientId) {
                sliders.push({
                    clientId: block.clientId,
                    sliderId: block.attributes.sliderId
                });
            }
            if (block.innerBlocks && block.innerBlocks.length > 0) {
                sliders = sliders.concat(findSlidersRecursively(block.innerBlocks));
            }
        });
        return sliders;
    };
    
    const existingSliders = findSlidersRecursively(allBlocks);
    return existingSliders.some(slider => slider.sliderId === currentSliderId);
};

// Funkcja generująca unikalne slider ID
const generateUniqueSliderID = (currentClientId) => {
    let newId;
    let attempts = 0;
    do {
        newId = `slider-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
        attempts++;
    } while (checkForDuplicateSliderIds(currentClientId, newId) && attempts < 10);
    
    return newId;
};

registerBlockType( metadata.name, {
	icon: icoSlider,

    providesContext: {
        "style": "style"
    },

    edit(props) {
        const { attributes, setAttributes, clientId } = props
        const { sliderId, spacing, autoSlideshow, autoAnimation, isInfiniteLoop, enableWheelScroll, readingDirection, maxWidthVw } = attributes
        const { getBlocksByClientId } = select('core/block-editor')
        const { updateBlockAttributes } = dispatch('core/block-editor')

        const style = JSON.parse( attributes.style )
        
        style.paddingLeft = spacing ? spacing : null
        style.paddingRight = spacing ? spacing : null
        style.spacing = null
        keys(style).forEach( key => !style[key] && delete style[key] )

        // set default width
        const defaultWidth = '500px'
        if ( !style.width ) {
            style.width = defaultWidth
            setAttributes({ style: JSON.stringify(style) })
        }

        // set default min-height
        const defaultMinHeight = '300px'
        if ( !style.minHeight ) {
            style.minHeight = defaultMinHeight
            setAttributes({ style: JSON.stringify(style) })
        }

        // Sprawdzenie i generowanie unikalnego slider ID
        useEffect(() => {
            if (!sliderId) {
                // Brak slider ID - wygeneruj nowe
                const newId = generateUniqueSliderID(clientId);
                setAttributes({ sliderId: newId });
            } else if (checkForDuplicateSliderIds(clientId, sliderId)) {
                // Duplikat znaleziony - wygeneruj nowe unikalne ID
                const newId = generateUniqueSliderID(clientId);
                setAttributes({ sliderId: newId });
                
                // Pokaż ostrzeżenie w konsoli
                console.warn(`🔄 Wykryto duplikat slider-id "${sliderId}", zmieniono na "${newId}"`);
            }
        }, [sliderId, clientId]);
        
        // pass attributes to children
        const blocksByClientId = getBlocksByClientId(clientId)[0]
        const children = blocksByClientId ? blocksByClientId.innerBlocks : null;
        if ( children && children.length > 0 ) children.forEach( child => updateBlockAttributes(child.clientId, { style: JSON.stringify(style) } ));

        const blockProps = useBlockProps();
        const innerBlocksProps = useInnerBlocksProps({}, {
            // allowedBlocks: [ 'arcanov/slider-element' ],
            renderAppender: () => null // Usuwamy appender z głównego kontenera
        });

        return (
            <>
                <InspectorControls>
                    <PanelBody title={ __( 'Slider Settings' ) }>
                        <TextControl
                            label={ __( 'Slider ID' ) }
                            className="text-control-custom"
                            value={ sliderId }
                            onChange={ sliderId => {
                                if (sliderId.length > 0) sliderId = encodeURIComponent( 
                                    sliderId
                                        .replace(/(&nbsp;)|[-]/g, ' ')
                                        .replace(/\s+/g, '-')
                                        .replace(/[^a-zA-Z0-9-]/g, '')
                                        .toLowerCase() 
                                    )

                                setAttributes({ sliderId })
                            } }
                            placeholder="change slider ID"
                        />

                        <Button
                            onClick={ () => { 
                                const newId = generateUniqueSliderID(clientId);
                                setAttributes({ sliderId: newId });
                            } }
                            disabled={ false }
                            isSmall
                            isDefault
                            className="components-range-control__reset"
                        >
                            { __( 'Generate unique slider ID' ) }
                        </Button>

                        {/* Pokaż ostrzeżenie jeśli wykryto duplikat */}
                        {sliderId && checkForDuplicateSliderIds(clientId, sliderId) && (
                            <div style={{
                                marginTop: '10px',
                                padding: '8px',
                                backgroundColor: '#fff3cd',
                                border: '1px solid #ffeaa7',
                                borderRadius: '4px',
                                fontSize: '12px'
                            }}>
                                ⚠️ { __('Duplicate slider ID detected! Click "Generate unique slider ID" to fix.') }
                            </div>
                        )}
                    </PanelBody>

                    <PanelBody title={ __( 'Slider Options' ) }>
                        <CheckboxControl
                            label={ __( 'Infinite Loop' ) }
                            checked={ isInfiniteLoop }
                            onChange={ isInfiniteLoop => {
                                setAttributes({ 
                                    isInfiniteLoop,
                                    timeStamp: Date.now()
                                })
                            }}
                            help={ __( 'Enable infinite scrolling - slider will loop continuously' ) }
                        />

                        <CheckboxControl
                            label={ __( 'Enable Wheel Scroll' ) }
                            checked={ enableWheelScroll }
                            onChange={ enableWheelScroll => {
                                setAttributes({ 
                                    enableWheelScroll,
                                    timeStamp: Date.now()
                                })
                            }}
                            help={ __( 'Allow horizontal scrolling with trackpad/mouse wheel' ) }
                        />

                        <div style={{ display: 'none' }}>
                        <SelectControl
                            label={ __( 'Reading Direction' ) }
                            value={ readingDirection || 'ltr' }
                            options={ [
                                { label: __( 'Left to Right (LTR)' ), value: 'ltr' },
                                { label: __( 'Right to Left (RTL)' ), value: 'rtl' }
                            ] }
                            onChange={ readingDirection => {
                                setAttributes({ 
                                    readingDirection,
                                    timeStamp: Date.now()
                                })
                            }}
                            help={ __( 'Controls wrap-around behavior: LTR wraps end→start, RTL wraps start→end' ) }
                        />
                        </div>
                    </PanelBody>

                    <PanelBody title={ __( 'Auto-Slideshow' ) } initialOpen={ false }>
                        <CheckboxControl
                            label={ __( 'Enable Auto-Slideshow' ) }
                            checked={ autoSlideshow.enabled }
                            onChange={ enabled => {
                                setAttributes({ 
                                    autoSlideshow: { ...autoSlideshow, enabled },
                                    // Wyłącz auto-animację jeśli włączamy slideshow
                                    autoAnimation: enabled ? { ...autoAnimation, enabled: false } : autoAnimation
                                })
                            }}
                        />

                        { autoSlideshow.enabled && (
                            <>
                                <SelectControl
                                    label={ __( 'Direction' ) }
                                    value={ autoSlideshow.direction }
                                    options={ [
                                        { label: __( 'Right →' ), value: 1 },
                                        { label: __( 'Left ←' ), value: -1 }
                                    ] }
                                    onChange={ direction => {
                                        setAttributes({ 
                                            autoSlideshow: { ...autoSlideshow, direction: parseInt(direction) }
                                        })
                                    }}
                                />

                                <RangeControl
                                    label={ __( 'Interval (seconds)' ) }
                                    value={ autoSlideshow.interval / 1000 }
                                    onChange={ seconds => {
                                        setAttributes({ 
                                            autoSlideshow: { ...autoSlideshow, interval: seconds * 1000 }
                                        })
                                    }}
                                    min={ 1 }
                                    max={ 10 }
                                    step={ 0.5 }
                                />

                                <div style={{ marginTop: '10px', fontSize: '12px', color: '#666' }}>
                                    { __( 'Current interval:' ) } { (autoSlideshow.interval / 1000).toFixed(1) }s
                                </div>

                                <CheckboxControl
                                    label={ __( 'Show Progress Bar' ) }
                                    checked={ autoSlideshow.progressBar?.enabled || false }
                                    onChange={ enabled => {
                                        setAttributes({ 
                                            autoSlideshow: { 
                                                ...autoSlideshow, 
                                                progressBar: { 
                                                    ...autoSlideshow.progressBar, 
                                                    enabled 
                                                }
                                            }
                                        })
                                    }}
                                    help={ __( 'Display progress indicator for slideshow timing' ) }
                                />

                                { autoSlideshow.progressBar?.enabled && (
                                    <SelectControl
                                        label={ __( 'Progress Bar Type' ) }
                                        value={ autoSlideshow.progressBar?.type || 'linear' }
                                        options={ [
                                            { label: __( 'Linear' ), value: 'linear' },
                                            { label: __( 'Circular' ), value: 'circular' }
                                        ] }
                                        onChange={ type => {
                                            setAttributes({ 
                                                autoSlideshow: { 
                                                    ...autoSlideshow, 
                                                    progressBar: { 
                                                        ...autoSlideshow.progressBar, 
                                                        type 
                                                    }
                                                }
                                            })
                                        }}
                                    />
                                )}
                            </>
                        )}
                    </PanelBody>

                    <PanelBody title={ __( 'Auto-Animation' ) } initialOpen={ false }>
                        <CheckboxControl
                            label={ __( 'Enable Auto-Animation' ) }
                            checked={ autoAnimation.enabled }
                            onChange={ enabled => {
                                setAttributes({ 
                                    autoAnimation: { ...autoAnimation, enabled },
                                    // Wyłącz slideshow jeśli włączamy auto-animację
                                    autoSlideshow: enabled ? { ...autoSlideshow, enabled: false } : autoSlideshow
                                })
                            }}
                        />

                        { autoAnimation.enabled && (
                            <>
                                <SelectControl
                                    label={ __( 'Direction' ) }
                                    value={ autoAnimation.direction }
                                    options={ [
                                        { label: __( 'Right →' ), value: 1 },
                                        { label: __( 'Left ←' ), value: -1 }
                                    ] }
                                    onChange={ direction => {
                                        setAttributes({ 
                                            autoAnimation: { ...autoAnimation, direction: parseInt(direction) }
                                        })
                                    }}
                                />

                                <RangeControl
                                    label={ __( 'Speed (px/s)' ) }
                                    value={ autoAnimation.speed }
                                    onChange={ speed => {
                                        setAttributes({ 
                                            autoAnimation: { ...autoAnimation, speed }
                                        })
                                    }}
                                    min={ 10 }
                                    max={ 200 }
                                    step={ 5 }
                                />

                                <div style={{ marginTop: '10px', fontSize: '12px', color: '#666' }}>
                                    { __( 'Current speed:' ) } { autoAnimation.speed }px/s
                                </div>
                            </>
                        )}
                    </PanelBody>

                    <PanelBody title={ __( 'Slide Dimensions' ) }>
                        {/* NOWA SEKCJA - MAX WIDTH */}
                        <div style={{ paddingBottom: '15px' }}>
                            <CheckboxControl
                                label={ __( 'Enable Max Width Limit' ) }
                                checked={ maxWidthVw !== null && maxWidthVw !== undefined }
                                onChange={ enabled => {
                                    if (enabled) {
                                        setAttributes({ maxWidthVw: 90 });
                                        const styleObj = JSON.parse(attributes.style);
                                        styleObj.maxWidth = `90vw`;
                                        setAttributes({ style: JSON.stringify(styleObj) });
                                    } else {
                                        setAttributes({ maxWidthVw: null });
                                        const styleObj = JSON.parse(attributes.style);
                                        delete styleObj.maxWidth;
                                        setAttributes({ style: JSON.stringify(styleObj) });
                                    }
                                }}
                                help={ __( 'Prevents slides from being wider than viewport on mobile' ) }
                            />
                            
                            { (maxWidthVw !== null && maxWidthVw !== undefined) && (
                                <>
                                    <RangeControl
                                        label={ __( 'Max Width (% of viewport)' ) }
                                        value={ maxWidthVw || 90 }
                                        onChange={ maxWidthVw => {
                                            setAttributes({ maxWidthVw });
                                            
                                            // Zaktualizuj style z max-width
                                            const styleObj = JSON.parse(attributes.style);
                                            styleObj.maxWidth = `${maxWidthVw}vw`;
                                            setAttributes({ style: JSON.stringify(styleObj) });
                                        }}
                                        min={ 30 }
                                        max={ 100 }
                                        step={ 5 }
                                    />
                                    
                                    <div style={{ marginTop: '5px', fontSize: '12px', color: '#666' }}>
                                        { __( 'Current max-width:' ) } { maxWidthVw }vw
                                    </div>
                                </>
                            )}
                            
                            { (maxWidthVw === null || maxWidthVw === undefined) && (
                                <div style={{ 
                                    marginTop: '5px', 
                                    padding: '8px', 
                                    backgroundColor: '#f0f0f1', 
                                    borderRadius: '4px',
                                    fontSize: '12px',
                                    color: '#666'
                                }}>
                                    { __( 'No max-width limit - slides can be any width' ) }
                                </div>
                            )}
                        </div>

                        <div style={{ paddingBottom: '15px' }}>
                            <CheckboxControl
                                label={ __( 'Window Width' ) }
                                checked={ style.width === '100vw' }
                                onChange={ isFullWidth => {
                                    if (isFullWidth) {
                                        style.width = '100vw'
                                    } else {
                                        style.width = defaultWidth
                                    }
                                    setAttributes({ style: JSON.stringify(style) })
                                }}
                                help={ __( 'Make slides take full viewport width' ) }
                            />
                            
                            {/* Pokaż range control tylko gdy nie jest full width */}
                            { style.width !== '100vw' && (
                                <>
                                    <RangeControl
                                        label={ __( 'Slide Width (px)' ) }
                                        value={ parseInt(style.width) || parseInt(defaultWidth) }
                                        onChange={ width => {
                                            style.width = `${width}px`
                                            setAttributes({ style: JSON.stringify(style) })
                                        }}
                                        min={ 50 }
                                        max={ 1000 }
                                        step={ 10 }
                                    />
                                    
                                    <div style={{ marginTop: '5px', fontSize: '12px', color: '#666' }}>
                                        { __( 'Current width:' ) } { style.width || defaultWidth }
                                    </div>
                                </>
                            )}
                            
                            <Button
                                onClick={ () => {
                                    style.width = defaultWidth
                                    setAttributes({ style: JSON.stringify(style) }) 
                                }}
                                disabled={ false }
                                isSmall
                                isDefault
                                style={{ marginTop: '10px' }}
                            >
                                { __( 'Reset to default' ) }
                            </Button>
                        </div>

                        <div style={{ paddingBottom: '15px' }}>
                            <CheckboxControl
                                label={ __( 'Window Height' ) }
                                checked={ style.minHeight === '100vh' }
                                onChange={ isWindowHeight => {
                                    if (isWindowHeight) {
                                        style.minHeight = '100vh'
                                        style.height = '100vh'
                                    } else {
                                        style.minHeight = defaultMinHeight
                                        style.height = null
                                    }
                                    setAttributes({ style: JSON.stringify(style) })
                                }}
                                help={ __( 'Make slides take full window height' ) }
                            />
                            
                            {/* Pokaż range control tylko gdy nie jest window height */}
                            { style.minHeight !== '100vh' && (
                                <>
                                    <RangeControl
                                        label={ __( 'Min Height (px)' ) }
                                        value={ parseInt(style.minHeight) || parseInt(defaultMinHeight) }
                                        onChange={ height => {
                                            style.minHeight = `${height}px`
                                            style.height = null // usuń fixed height
                                            setAttributes({ style: JSON.stringify(style) })
                                        }}
                                        min={ 50 }
                                        max={ 1000 }
                                        step={ 10 }
                                    />
                                    
                                    <div style={{ marginTop: '5px', fontSize: '12px', color: '#666' }}>
                                        { __( 'Current min-height:' ) } { style.minHeight || defaultMinHeight }
                                    </div>
                                </>
                            )}
                            
                            <Button
                                onClick={ () => {
                                    style.minHeight = defaultMinHeight
                                    style.height = null
                                    setAttributes({ style: JSON.stringify(style) }) 
                                }}
                                disabled={ false }
                                isSmall
                                isDefault
                                style={{ marginTop: '10px' }}
                            >
                                { __( 'Reset to default' ) }
                            </Button>
                        </div>
                    </PanelBody>

                    <PanelBody title={ __( 'Spacing' ) }>
                        <HeightControl
                            label={ __( 'Each slide - between spacing') }
                            onChange={ spacing => setAttributes({ spacing }) }
                            value={ spacing }
                        />
                        <Button
                            onClick={ () => setAttributes({ spacing: '' }) }
                            disabled={ false }
                            isSmall
                            isDefault
                            style={{ marginTop: '10px' }}
                        >
                            { __( 'Reset spacing' ) }
                        </Button>
                    </PanelBody>
                </InspectorControls>

                <div { ...blockProps }>
                    <div className="arcanov-slider__admin">
                        <div className="arcanov-slider__admin__row">
                            <div { ...innerBlocksProps } />
                        </div>
                        {/* Dodajemy appender na końcu */}
                        <div style={{ 
                            display: 'block', 
                            width: '100%', 
                            margin: '15px 0',
                            textAlign: 'center'
                        }}>
                            <Button 
                                isSecondary
                                onClick={() => {
                                    const { insertBlock } = dispatch('core/block-editor');
                                    const newBlock = wp.blocks.createBlock('arcanov/slider-element');
                                    insertBlock(newBlock, undefined, clientId);
                                }}
                            >
                                { __( 'Add Slide' ) }
                            </Button>
                        </div>
                    </div>
                </div>
            </>
        )
    },
    save({ attributes }) {
        const { sliderId, autoSlideshow, autoAnimation, isInfiniteLoop, enableWheelScroll, readingDirection } = attributes

        // Buduj klasy CSS na podstawie prostych atrybutów boolean
        let combinedClassNames = '';
        
        if (isInfiniteLoop) {
            combinedClassNames += ' arcanov-slider--infinite-loop';
        }
        
        if (!enableWheelScroll) {
            combinedClassNames += ' arcanov-slider--no-wheel-scroll';
        }
        
        const style = JSON.parse( attributes.style )
        
        // Przygotuj dane konfiguracyjne dla front-script
        const sliderConfig = {
            autoSlideshow,
            autoAnimation,
            isInfiniteLoop,
            enableWheelScroll,
            readingDirection: readingDirection || 'ltr'
        };

        const innerBlocksProps = useInnerBlocksProps.save({});
        
        // Render progress bar if enabled
        const renderProgressBar = () => {
            if (!autoSlideshow.enabled || !autoSlideshow.progressBar?.enabled) {
                return null;
            }
            
            if (autoSlideshow.progressBar.type === 'circular') {
                return (
                    <div className="arcanov-slider__progress arcanov-slider__progress--circular">
                        <svg viewBox="0 0 24 24">
                            <circle cx="12" cy="12" r="10" className="arcanov-slider__progress-bg" />
                            <circle cx="12" cy="12" r="10" className="arcanov-slider__progress-fill" />
                        </svg>
                    </div>
                );
            }
            
            return (
                <div className="arcanov-slider__progress arcanov-slider__progress--linear">
                    <div className="arcanov-slider__progress-fill"></div>
                </div>
            );
        };
            
        return (
            <>
                <div 
                    className={ `arcanov-slider${combinedClassNames}` } 
                    slider-id={ sliderId } 
                    data-style={ JSON.stringify(style) }
                    data-config={ JSON.stringify(sliderConfig) }
                >
                    <div className="arcanov-slider__row" { ...innerBlocksProps }></div>
                    { renderProgressBar() }
                </div>
            </>
        )
    }
})