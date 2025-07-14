# OFFactory Slider - API Documentation

## Dostęp do API

Po załadowaniu strony wszystkie slidery są automatycznie inicjalizowane i dostępne przez globalne API:

```javascript
// Pobierz konkretny slider po ID
const slider = window.OffSliderAPI.getSlider('slider-123456');

// Pobierz wszystkie slidery na stronie
const allSliders = window.OffSliderAPI.getAllSliders();
```

## Metody publiczne slidera

### Sterowanie manualne

```javascript
// Przejdź do następnego slajdu (z momentum physics)
slider.nextSlide();

// Przejdź do poprzedniego slajdu (z momentum physics)
slider.prevSlide();

// Alternatywnie można użyć:
slider.moveRightSmooth();
slider.moveLeftSmooth();
```

### Auto-Slideshow

```javascript
// Rozpocznij auto-slideshow w prawo co 3 sekundy
slider.startAutoSlideshow(1, 3000);

// Rozpocznij auto-slideshow w lewo co 5 sekund
slider.startAutoSlideshow(-1, 5000);

// Zatrzymaj slideshow
slider.stopAutoSlideshow();

// Zmień interwał działającego slideshow
slider.setSlideshowInterval(2000); // 2 sekundy
```

### Auto-Animacja (ciągły ruch)

```javascript
// Rozpocznij animację w prawo z prędkością 50px/s
slider.startContinuousAnimation(1, 50);

// Rozpocznij animację w lewo z prędkością 100px/s
slider.startContinuousAnimation(-1, 100);

// Zatrzymaj animację
slider.stopContinuousAnimation();

// Zmień prędkość działającej animacji
slider.setAutoSpeed(75); // 75px/s
```

### Kontrola animacji

```javascript
// Zatrzymaj wszystkie animacje (momentum, auto, slideshow)
slider.stopAllAnimations();

// Sprawdź stan slidera
console.log('Momentum aktywny:', slider.isMomentumAnimating);
console.log('Auto-animacja aktywna:', slider.isAutoAnimating);
console.log('Slideshow aktywny:', slider.isSlideshow);
```

## Przykłady użycia

### 1. Slider z przyciskami nawigacji

```html
<!-- WordPress automatycznie generuje te atrybuty -->
<div class="off-slider" slider-id="my-slider">
    <div class="off-slider__row">
        <!-- Slajdy -->
    </div>
</div>

<!-- Przyciski nawigacji (generowane przez bloki WordPress) -->
<button class="off-slider__navigation--prev" for-slider="my-slider">
    ← Previous
</button>
<button class="off-slider__navigation--next" for-slider="my-slider">
    Next →
</button>
```

### 2. Kontrola przez JavaScript

```javascript
document.addEventListener('DOMContentLoaded', () => {
    const slider = window.OffSliderAPI.getSlider('my-slider');
    
    if (slider) {
        // Rozpocznij slideshow po 2 sekundach
        setTimeout(() => {
            slider.startAutoSlideshow(1, 4000);
        }, 2000);
        
        // Zatrzymaj slideshow po kliknięciu w slider
        slider.track.addEventListener('click', () => {
            slider.stopAutoSlideshow();
        });
    }
});
```

### 3. Interaktywne kontrolki

```html
<div class="slider-controls">
    <button onclick="controlSlider('play')">▶ Play Slideshow</button>
    <button onclick="controlSlider('pause')">⏸ Pause</button>
    <button onclick="controlSlider('prev')">← Previous</button>
    <button onclick="controlSlider('next')">Next →</button>
    <button onclick="controlSlider('auto-left')">🎬 Auto Left</button>
    <button onclick="controlSlider('auto-right')">🎬 Auto Right</button>
</div>

<script>
function controlSlider(action) {
    const slider = window.OffSliderAPI.getSlider('my-slider');
    if (!slider) return;
    
    switch(action) {
        case 'play':
            slider.startAutoSlideshow(1, 3000);
            break;
        case 'pause':
            slider.stopAutoSlideshow();
            break;
        case 'prev':
            slider.prevSlide();
            break;
        case 'next':
            slider.nextSlide();
            break;
        case 'auto-left':
            slider.startContinuousAnimation(-1, 50);
            break;
        case 'auto-right':
            slider.startContinuousAnimation(1, 50);
            break;
    }
}
</script>
```

### 4. Responsywne kontrolki z suwakami

```html
<div class="slider-advanced-controls">
    <label>
        Slideshow Speed: 
        <input type="range" id="slideshow-speed" min="1000" max="8000" value="3000">
        <span id="slideshow-display">3.0s</span>
    </label>
    
    <label>
        Animation Speed: 
        <input type="range" id="animation-speed" min="10" max="200" value="50">
        <span id="animation-display">50px/s</span>
    </label>
</div>

<script>
document.getElementById('slideshow-speed').addEventListener('input', (e) => {
    const interval = parseInt(e.target.value);
    document.getElementById('slideshow-display').textContent = (interval/1000).toFixed(1) + 's';
    
    const slider = window.OffSliderAPI.getSlider('my-slider');
    if (slider && slider.isSlideshow) {
        slider.setSlideshowInterval(interval);
    }
});

document.getElementById('animation-speed').addEventListener('input', (e) => {
    const speed = parseInt(e.target.value);
    document.getElementById('animation-display').textContent = speed + 'px/s';
    
    const slider = window.OffSliderAPI.getSlider('my-slider');
    if (slider && slider.isAutoAnimating) {
        slider.setAutoSpeed(speed);
    }
});
</script>
```

## Obsługa zdarzeń

Slider automatycznie obsługuje:

- **Touch/Drag events**: Przeciąganie palcem lub myszą z momentum physics
- **Navigation buttons**: Kliknięcie w elementy z atrybutem `for-slider="slider-id"`
- **Auto-pause**: Slideshow automatycznie pauzuje podczas interakcji i wznawia po jej zakończeniu
- **Responsive**: Automatycznie dostosowuje się do zmiany rozmiaru okna

## Konfiguracja z WordPress

Wszystkie opcje można ustawić w panelu WordPress:

1. **Slider Options**: Infinite Loop, Animating, Moving by steps
2. **Auto-Slideshow**: Enable, Direction, Interval
3. **Auto-Animation**: Enable, Direction, Speed  
4. **Dimensions**: Width, Height, Min-width, Min-height
5. **Navigation**: Łączenie przycisków z konkretnym sliderem

## Debugowanie

```javascript
// Sprawdź wszystkie dostępne slidery
console.log(window.OffSliderAPI.getAllSliders());

// Sprawdź stan konkretnego slidera
const slider = window.OffSliderAPI.getSlider('my-slider');
console.log({
    currentOffset: slider.currentOffset,
    isAnimating: slider.isMomentumAnimating,
    isAutoAnimating: slider.isAutoAnimating,
    isSlideshow: slider.isSlideshow,
    itemWidth: slider.itemWidth,
    visibleItems: slider.visibleItems
});
```