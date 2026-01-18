import { registerBlockType } from '@wordpress/blocks';
import { 
    useBlockProps, 
    useInnerBlocksProps,
    BlockContextProvider,
    __experimentalUseBlockPreview as useBlockPreview,
    store as blockEditorStore
} from '@wordpress/block-editor';
import { useSelect } from '@wordpress/data';
import { useState, memo } from '@wordpress/element';
import { Spinner } from '@wordpress/components';
import { store as coreStore } from '@wordpress/core-data';

import { icoSliderElement } from '../../misc/icons.jsx'
import metadata from './block.json'

// Edytowalny blok - po prostu renderuje innerBlocks z BlockContextProvider
function SlideInnerBlocks({ style, blockContext }) {
    // BlockContextProvider MUSI być NA ZEWNĄTRZ tego komponentu
    // więc tylko renderujemy innerBlocks
    const innerBlocksProps = useInnerBlocksProps(
        { 
            className: 'arcanov-slider__admin__slide',
            style: style
        },
        {}
    );
    
    return <div {...innerBlocksProps} />;
}

// same like in core/post-template
function SlideBlockPreview({ blocks, blockContextId, isHidden, setActiveBlockContextId, style }) {
    const blockPreviewProps = useBlockPreview({
        blocks,
        props: {
            className: 'wp-block-post arcanov-slider__admin__slide',
            style: style
        },
    });

    const handleOnClick = () => {
        setActiveBlockContextId(blockContextId);
    };

    const previewStyle = {
        display: isHidden ? 'none' : undefined,
    };

    return (
        <div
            {...blockPreviewProps}
            tabIndex={0}
            role="button"
            onClick={handleOnClick}
            onKeyPress={handleOnClick}
            style={previewStyle}
        />
    );
}

const MemoizedSlideBlockPreview = memo(SlideBlockPreview);

registerBlockType(metadata.name, {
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
        'query',
        'displayLayout',
        'templateSlug',
        'previewPostType'
    ],
    
    providesContext: {
        'postId': 'postId',
        'postType': 'postType'
    },
    
    edit(props) {
        const { 
            attributes, 
            setAttributes, 
            context,
            clientId 
        } = props;
        
        const { 
            query = {},
            queryId,
            previewPostType
        } = context;
        
        const [activeBlockContextId, setActiveBlockContextId] = useState();
        
        const isInQueryLoop = !!queryId;
        
        // DOKŁADNIE JAK W core/post-template
        const { posts, blocks } = useSelect(
            (select) => {
                if (!isInQueryLoop) {
                    return { posts: null, blocks: [] };
                }
                
                const { getEntityRecords } = select(coreStore);
                const { getBlocks } = select(blockEditorStore);
                
                const {
                    perPage,
                    offset = 0,
                    postType,
                    order,
                    orderBy,
                    author,
                    search,
                    exclude,
                    sticky,
                    inherit,
                    taxQuery,
                    parents,
                    format,
                    ...restQueryArgs
                } = query;
                
                const queryArgs = {
                    offset: offset || 0,
                    order,
                    orderby: orderBy,
                };
                
                if (perPage) queryArgs.per_page = perPage;
                if (author) queryArgs.author = author;
                if (search) queryArgs.search = search;
                if (exclude?.length) queryArgs.exclude = exclude;
                if (parents?.length) queryArgs.parent = parents;
                if (format?.length) queryArgs.format = format;
                
                const usedPostType = previewPostType || postType || 'post';
                
                return {
                    posts: getEntityRecords('postType', usedPostType, {
                        ...queryArgs,
                        ...restQueryArgs,
                    }),
                    blocks: getBlocks(clientId),
                };
            },
            [query, queryId, isInQueryLoop, clientId, previewPostType]
        );

        // Logika stylów
        const contextStyle = context.style ? JSON.parse(context.style) : {};
        const style = attributes.style ? JSON.parse(attributes.style) : {};
        const areStylesEqual = Object.keys(contextStyle).every(key => contextStyle[key] === style[key]);

        if (context.style && !areStylesEqual) {
            setAttributes({ style: context.style });
        }

        // TRYB 1: Normalny slide
        if (!isInQueryLoop) {
            const blockProps = useBlockProps({
                className: 'arcanov-slider__admin__slide', 
                style
            });

            const innerBlocksProps = useInnerBlocksProps({});

            return <div {...innerBlocksProps} {...blockProps} />;
        }

        // TRYB 2: Post Template
        const blockProps = useBlockProps({
            className: 'arcanov-slider__admin__slides-wrapper'
        });

        if (!posts) {
            return (
                <div {...blockProps}>
                    <Spinner />
                </div>
            );
        }

        if (!posts.length) {
            return (
                <div {...blockProps}>
                    <p>Brak wyników.</p>
                </div>
            );
        }

        // DOKŁADNIE JAK W core/post-template
        const blockContexts = posts.map((post) => ({
            postType: post.type,
            postId: post.id,
        }));

        // Renderowanie z BlockContextProvider NA ZEWNĄTRZ componentu
        return (
            <div {...blockProps}>
                {blockContexts && blockContexts.map((blockContext) => {
                    const isActive = blockContext.postId === (activeBlockContextId || blockContexts[0]?.postId);
                    
                    return (
                        <BlockContextProvider
                            key={blockContext.postId}
                            value={blockContext}
                        >
                            {isActive ? (
                                <SlideInnerBlocks 
                                    style={style}
                                    blockContext={blockContext}
                                />
                            ) : (
                                <MemoizedSlideBlockPreview
                                    blocks={blocks}
                                    blockContextId={blockContext.postId}
                                    setActiveBlockContextId={setActiveBlockContextId}
                                    isHidden={false}
                                    style={style}
                                />
                            )}
                        </BlockContextProvider>
                    );
                })}
            </div>
        );
    },
    
    save({ attributes }) {
        const style = attributes.style ? JSON.parse(attributes.style) : {};

        const blockProps = useBlockProps.save({
            className: "arcanov-slider__slide", 
            style: style
        });

        const innerBlocksProps = useInnerBlocksProps.save({});

        return (
            <div {...blockProps}>
                <div {...innerBlocksProps} />
            </div>
        );
    }
})