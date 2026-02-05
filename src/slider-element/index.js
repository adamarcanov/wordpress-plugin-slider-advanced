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


function SlideInnerBlocks({ style, blockContext }) {
    const innerBlocksProps = useInnerBlocksProps(
        { 
            className: 'arcanov-slider__admin__slide',
            style: style
        },
        {}
    );
    
    return <div {...innerBlocksProps} />;
}

// Preview blok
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
        cursor: 'pointer',
        ...style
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
                    include, // Add include parameter!
                    ...restQueryArgs
                } = query;
                
                const queryArgs = {
                    offset: offset || 0,
                    order,
                    orderby: orderBy,
                };
                
                // Handle include parameter for selected posts
                if (include && Array.isArray(include) && include.length > 0) {
                    // If we have specific post IDs, use them
                    queryArgs.include = include;
                    queryArgs.orderby = 'include'; // Preserve order
                    // Don't use offset/perPage when including specific posts
                    delete queryArgs.offset;
                } else {
                    // Standard query parameters
                    if (perPage) queryArgs.per_page = perPage;
                }
                
                if (author) queryArgs.author = author;
                if (search) queryArgs.search = search;
                if (exclude?.length) queryArgs.exclude = exclude;
                if (parents?.length) queryArgs.parent = parents;
                if (format?.length) queryArgs.format = format;
                
                const usedPostType = previewPostType || postType || 'post';
                
                // console.log('Slider Query Args:', {
                //     usedPostType,
                //     queryArgs,
                //     originalQuery: query
                // });
                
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

        // TRYB 1: Normalny slide (poza pętlą)
        if (!isInQueryLoop) {
            const blockProps = useBlockProps({ className: 'arcanov-slider__admin__slide', style });
            const innerBlocksProps = useInnerBlocksProps({});
            return <div {...innerBlocksProps} {...blockProps} />;
        }

        // TRYB 2: Post Template
        const blockProps = useBlockProps({
            className: 'arcanov-slider__admin__slides-wrapper'
        });

        if (!posts) {
            return <div {...blockProps}><Spinner /></div>;
        }

        if (!posts.length) {
            // Show debug info when no posts found
            const hasInclude = query.include && Array.isArray(query.include) && query.include.length > 0;
            return (
                <div {...blockProps}>
                    <p>Brak wyników.</p>
                    {hasInclude && (
                        <p style={{fontSize: '12px', color: '#666'}}>
                            Szukano postów z ID: {query.include.join(', ')}
                        </p>
                    )}
                </div>
            );
        }

        return (
            <div {...blockProps}>
                {posts.map((post) => {
                    const blockContext = {
                        postType: post.type,
                        postId: post.id,
                    };

                    const isActive = blockContext.postId === (activeBlockContextId || posts[0]?.id);

                    return (
                        <BlockContextProvider
                            key={post.id}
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
                                    blockContextId={post.id}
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
        const blockProps = useBlockProps.save({ className: "arcanov-slider__slide", style });
        const innerBlocksProps = useInnerBlocksProps.save({});
        return (
            <div {...blockProps}>
                <div {...innerBlocksProps} />
            </div>
        );
    }
})