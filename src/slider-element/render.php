<?php
/**
 * Render dla Arcanov Slider Element
 * Działa w 2 trybach: normalny slide LUB post template
 */

$query_id = $block->context['queryId'] ?? null;
$is_query_loop = !empty($query_id);

// Funkcja pomocnicza do konwersji camelCase -> kebab-case
if (!function_exists('arcanov_camel_to_kebab')) {
    function arcanov_camel_to_kebab($string) {
        return strtolower(preg_replace('/([a-z])([A-Z])/', '$1-$2', $string));
    }
}

// Style z atrybutów - POPRAWIONA KONWERSJA
$style_attr = isset($attributes['style']) ? json_decode($attributes['style'], true) : array();
$style_string = '';
if (!empty($style_attr)) {
    foreach ($style_attr as $property => $value) {
        // Konwertujemy camelCase na kebab-case
        $css_property = arcanov_camel_to_kebab($property);
        $style_string .= esc_attr($css_property) . ':' . esc_attr($value) . ';';
    }
}

// TRYB 1: Normalny slide (bez Query Loop)
if (!$is_query_loop) {
    $wrapper_attributes = get_block_wrapper_attributes(array(
        'class' => 'arcanov-slider__slide',
        'style' => $style_string
    ));
    
    echo '<div ' . $wrapper_attributes . '>';
    echo '<div>' . $content . '</div>';
    echo '</div>';
    return;
}

// TRYB 2: Post Template w Query Loop
$query = $block->context['query'] ?? array();

$query_args = array(
    'post_type' => $query['postType'] ?? 'post',
    'posts_per_page' => $query['perPage'] ?? 3,
    'offset' => $query['offset'] ?? 0,
    'order' => $query['order'] ?? 'DESC',
    'orderby' => $query['orderBy'] ?? 'date',
);

// Handle include parameter for selected posts
if (!empty($query['include']) && is_array($query['include'])) {
    // Use specific post IDs
    $query_args['post__in'] = array_map('intval', $query['include']);
    $query_args['orderby'] = 'post__in'; // Preserve order
    
    // Remove pagination when using specific posts
    unset($query_args['posts_per_page']);
    unset($query_args['offset']);
    
    // Debug log
    // error_log('[Slider Render] Using include IDs: ' . implode(', ', $query_args['post__in']));
}

// Dodatkowe parametry
if (!empty($query['taxQuery'])) {
    $query_args['tax_query'] = $query['taxQuery'];
}

if (!empty($query['author'])) {
    $query_args['author'] = $query['author'];
}

if (!empty($query['search'])) {
    $query_args['s'] = $query['search'];
}

if (!empty($query['exclude']) && is_array($query['exclude'])) {
    $query_args['post__not_in'] = array_map('intval', $query['exclude']);
}

// Debug log
// error_log('[Slider Render] Final query args: ' . print_r($query_args, true));

$loop = new WP_Query($query_args);

if (!$loop->have_posts()) {
    // Debug info when no posts found
    $debug_info = '';
    if (!empty($query['include'])) {
        $debug_info = ' (szukano ID: ' . implode(', ', $query['include']) . ')';
    }
    // error_log('[Slider Render] No posts found' . $debug_info);
    return '';
}

// error_log('[Slider Render] Found ' . $loop->found_posts . ' posts');

$output = '';

// Każdy post jako osobny slide
while ($loop->have_posts()) {
    $loop->the_post();
    
    $post_id = get_the_ID();
    $post_type = get_post_type();
    
    // Renderujemy inner blocks z kontekstem
    $inner_content = '';
    foreach ($block->inner_blocks as $inner_block) {
        $inner_block->context['postId'] = $post_id;
        $inner_block->context['postType'] = $post_type;
        
        $inner_content .= $inner_block->render();
    }
    
    // TWOJA ORYGINALNA STRUKTURA SLIDE
    $output .= sprintf(
        '<div class="arcanov-slider__slide" style="%s" data-post-id="%d"><div>%s</div></div>',
        esc_attr($style_string),
        $post_id,
        $inner_content
    );
}

wp_reset_postdata();

echo $output;