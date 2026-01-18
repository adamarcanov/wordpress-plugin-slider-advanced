// index.js
import { registerBlockType } from '@wordpress/blocks';
import { useBlockProps, useInnerBlocksProps, BlockContextProvider } from '@wordpress/block-editor';
import { useSelect } from '@wordpress/data';
import { __ } from '@wordpress/i18n';
import { Spinner } from '@wordpress/components';

import { icoSliderElement } from '../../misc/icons.jsx'
import metadata from './block.json'

registerBlockType( metadata.name, {
    icon: icoSliderElement,

    attributes: {
        style: {
            type: 'string',
            default: '{}'
        }
    },
    
    usesContext: [ 
        'style',
        'queryId',
        'query'
    ],
    
    providesContext: {
        'postId': 'postId',
        'postType': 'postType'
    },
    
    edit(props) {
        const { attributes, setAttributes, context, clientId } = props;
        const { query, queryId } = context;
        
        const isInQueryLoop = !!queryId;
        
        const { posts, innerBlocks, blocksByClientId } = useSelect(
            ( select ) => {
                if (!isInQueryLoop) {
                    return { posts: null, innerBlocks: [], blocksByClientId: {} };
                }
                
                const { getEntityRecords } = select('core');
                const { getBlocks, getBlock } = select('core/block-editor');
                
                const queryArgs = {
                    per_page: query?.perPage || 10,
                    offset: query?.offset || 0,
                    order: query?.order || 'desc',
                    orderby: query?.orderBy || 'date',
                    _embed: 'wp:featuredmedia',
                    ...query
                };

                const postType = query?.postType || 'post';
                const blocks = getBlocks(clientId);
                
                return {
                    posts: getEntityRecords('postType', postType, queryArgs),
                    innerBlocks: blocks,
                    blocksByClientId: blocks.reduce((acc, block) => {
                        acc[block.clientId] = getBlock(block.clientId);
                        return acc;
                    }, {})
                };
            },
            [ query, queryId, isInQueryLoop, clientId ]
        );

        const { selectBlock } = wp.data.useDispatch('core/block-editor');

        // Logika stylów
        const contextStyle = context.style ? JSON.parse( context.style ) : {};
        const style = attributes.style ? JSON.parse( attributes.style ) : {};
        const areStylesEqual = Object.keys(contextStyle).every(key => contextStyle[key] === style[key]);

        if ( context.style && !areStylesEqual ) {
            setAttributes({ style: context.style });
        }

        // TRYB 1: Normalny slide (bez Query Loop)
        if (!isInQueryLoop) {
            const blockProps = useBlockProps({
                className: 'arcanov-slider__admin__slide', 
                style
            });

            const innerBlocksProps = useInnerBlocksProps({});

            return (
                <div { ...innerBlocksProps } { ...blockProps } />
            );
        }

        // TRYB 2: Post Template mode
        const blockProps = useBlockProps({
            className: 'arcanov-slider__admin__slides-wrapper'
        });

        const innerBlocksProps = useInnerBlocksProps(
            { 
                className: 'arcanov-slider__admin__template',
                style: { display: 'none' }
            },
            {}
        );

        if (!posts) {
            return (
                <div { ...blockProps }>
                    <Spinner />
                </div>
            );
        }

        if (!innerBlocks?.length) {
            return (
                <div { ...blockProps }>
                    <div style={{
                        padding: '20px',
                        background: '#f0f0f0',
                        border: '2px dashed #ccc',
                        textAlign: 'center'
                    }}>
                        <strong>🔄 Query Loop Mode</strong><br/>
                        <small>Wykryto {posts.length} postów - dodaj bloki aby je wyświetlić</small>
                    </div>
                    <div { ...innerBlocksProps } />
                </div>
            );
        }

        // Renderujemy podgląd
        return (
            <div { ...blockProps }>
                {/* Template do edycji */}
                <div style={{
                    padding: '10px',
                    background: '#fff3cd',
                    border: '2px dashed #856404',
                    marginBottom: '15px'
                }}>
                    <div style={{fontSize: '11px', fontWeight: 'bold', marginBottom: '8px', color: '#856404'}}>
                        ✏️ EDYTOR SZABLONU
                    </div>
                    <div { ...innerBlocksProps } />
                </div>
                
                <div style={{
                    padding: '10px',
                    background: '#d1ecf1',
                    border: '1px solid #bee5eb',
                    marginBottom: '10px',
                    fontSize: '11px',
                    textAlign: 'center',
                    color: '#0c5460'
                }}>
                    <strong>👇 PODGLĄD ({posts.length} produktów)</strong>
                </div>
                
                {/* Renderujemy każdy post z AKTUALNYMI atrybutami i selekcją */}
                { posts.map((post) => {
                    const BlockEdit = wp.blockEditor.BlockEdit;
                    
                    return (
                        <BlockContextProvider
                            key={post.id}
                            value={{
                                postId: post.id,
                                postType: post.type,
                            }}
                        >
                            <div 
                                className="arcanov-slider__admin__slide"
                                style={{
                                    ...style,
                                    marginBottom: '15px',
                                    border: '1px solid #e0e0e0',
                                    padding: '10px',
                                    cursor: 'pointer'
                                }}
                                data-post-id={post.id}
                            >
                                <div style={{
                                    fontSize: '9px',
                                    opacity: 0.6,
                                    padding: '4px 8px',
                                    background: '#2271b1',
                                    color: 'white',
                                    marginBottom: '8px'
                                }}>
                                    Post #{post.id}: {post.title?.rendered || 'Untitled'}
                                </div>
                                
                                {/* Renderujemy z AKTUALNYMI atrybutami i handlerem kliknięcia */}
                                { innerBlocks.map((block) => {
                                    const currentBlock = blocksByClientId[block.clientId];
                                    if (!currentBlock) return null;
                                    
                                    return (
                                        <div
                                            key={`${post.id}-${block.clientId}`}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                selectBlock(block.clientId);
                                            }}
                                            style={{ position: 'relative' }}
                                        >
                                            <BlockEdit
                                                name={currentBlock.name}
                                                isSelected={false}
                                                attributes={currentBlock.attributes}
                                                setAttributes={() => {}}
                                                clientId={block.clientId}
                                                context={{
                                                    postId: post.id,
                                                    postType: post.type,
                                                }}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </BlockContextProvider>
                    );
                })}
            </div>
        );
    },
    
    save({ attributes }) {
        const style = attributes.style ? JSON.parse( attributes.style ) : {};

        const blockProps = useBlockProps.save({
            className: "arcanov-slider__slide", 
            style: style
        });

        const innerBlocksProps = useInnerBlocksProps.save({});

        return (
            <div { ...blockProps }>
                <div { ...innerBlocksProps } />
            </div>
        )
    }
} )