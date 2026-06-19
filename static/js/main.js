// Application State
let appState = {
    releases: [],
    filteredReleases: [],
    activeFilter: 'all',
    searchQuery: '',
    selectedRelease: null,
    selectedStyle: 'announcement'
};

// DOM Elements
const elements = {
    refreshBtn: document.getElementById('btn-refresh'),
    refreshIcon: document.getElementById('refresh-icon'),
    lastUpdatedTime: document.getElementById('last-updated-time'),
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search'),
    filterContainer: document.getElementById('filter-container'),
    releasesTimeline: document.getElementById('releases-timeline'),
    loadingContainer: document.getElementById('loading-container'),
    emptyState: document.getElementById('empty-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    btnRetry: document.getElementById('btn-retry'),
    btnResetFilters: document.getElementById('btn-reset-filters'),
    
    // Modal Elements
    tweetModal: document.getElementById('tweet-modal'),
    modalClose: document.getElementById('modal-close'),
    btnModalCancel: document.getElementById('btn-modal-cancel'),
    btnModalTweet: document.getElementById('btn-modal-tweet'),
    previewBadge: document.getElementById('preview-badge'),
    previewDate: document.getElementById('preview-date'),
    previewText: document.getElementById('preview-text'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCounter: document.getElementById('char-counter'),
    styleOptions: document.querySelector('.style-options')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    // Initial Fetch
    fetchReleases(false);
    
    // Bind Event Listeners
    setupEventListeners();
    
    // Initialize Lucide Icons
    lucide.createIcons();
});

// Setup Event Listeners
function setupEventListeners() {
    // Refresh action
    elements.refreshBtn.addEventListener('click', () => fetchReleases(true));
    elements.btnRetry.addEventListener('click', () => fetchReleases(true));
    
    // Search input changes
    elements.searchInput.addEventListener('input', handleSearchInput);
    elements.clearSearchBtn.addEventListener('click', clearSearch);
    
    // Filter pill selections
    elements.filterContainer.addEventListener('click', handleFilterSelection);
    elements.btnResetFilters.addEventListener('click', resetFilters);
    
    // Modal actions
    elements.modalClose.addEventListener('click', closeModal);
    elements.btnModalCancel.addEventListener('click', closeModal);
    elements.btnModalTweet.addEventListener('click', shareOnTwitter);
    elements.tweetTextarea.addEventListener('input', updateCharCount);
    
    // Tweet style presets
    elements.styleOptions.addEventListener('click', handleStyleSelection);
}

// Fetch Release Notes from Backend API
async function fetchReleases(forceRefresh = false) {
    showLoading(true);
    showError(false);
    
    if (forceRefresh) {
        elements.refreshIcon.classList.add('spinning');
        elements.refreshBtn.disabled = true;
    }
    
    try {
        const url = `/api/releases?refresh=${forceRefresh}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            appState.releases = data.releases;
            
            // Format Last Updated Text
            if (data.last_fetched) {
                const date = new Date(data.last_fetched);
                elements.lastUpdatedTime.textContent = `Last Checked: ${formatRelativeTime(date)}`;
            } else {
                elements.lastUpdatedTime.textContent = 'Last Checked: Just now';
            }
            
            // Filter and Render
            applyFiltersAndSearch();
        } else {
            throw new Error(data.error || 'Unknown error occurred while fetching releases.');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        elements.errorMessage.textContent = error.message || 'Could not connect to the Google Cloud release notes feed.';
        showError(true);
        showLoading(false);
    } finally {
        if (forceRefresh) {
            elements.refreshIcon.classList.remove('spinning');
            elements.refreshBtn.disabled = false;
        }
    }
}

// Filter and Search Logic
function handleSearchInput(e) {
    appState.searchQuery = e.target.value.trim().toLowerCase();
    
    // Show/hide clear button
    if (appState.searchQuery.length > 0) {
        elements.clearSearchBtn.style.display = 'flex';
    } else {
        elements.clearSearchBtn.style.display = 'none';
    }
    
    applyFiltersAndSearch();
}

function clearSearch() {
    elements.searchInput.value = '';
    appState.searchQuery = '';
    elements.clearSearchBtn.style.display = 'none';
    applyFiltersAndSearch();
}

function handleFilterSelection(e) {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    
    // Update active class
    const pills = elements.filterContainer.querySelectorAll('.filter-pill');
    pills.forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    
    // Update State
    appState.activeFilter = pill.dataset.type;
    applyFiltersAndSearch();
}

function resetFilters() {
    // Reset inputs
    clearSearch();
    
    // Reset filter pill UI
    const pills = elements.filterContainer.querySelectorAll('.filter-pill');
    pills.forEach(p => p.classList.remove('active'));
    pills[0].classList.add('active');
    
    appState.activeFilter = 'all';
    applyFiltersAndSearch();
}

function applyFiltersAndSearch() {
    const query = appState.searchQuery;
    const filter = appState.activeFilter;
    
    appState.filteredReleases = appState.releases.filter(release => {
        // 1. Filter match
        const matchesFilter = filter === 'all' || release.type.toLowerCase() === filter.toLowerCase();
        
        // 2. Search match (search date, type, html content, or text content)
        const matchesSearch = !query || 
            release.date.toLowerCase().includes(query) ||
            release.type.toLowerCase().includes(query) ||
            release.text.toLowerCase().includes(query);
            
        return matchesFilter && matchesSearch;
    });
    
    renderTimeline();
}

// Render Timeline to DOM
function renderTimeline() {
    showLoading(false);
    
    if (appState.filteredReleases.length === 0) {
        elements.releasesTimeline.innerHTML = '';
        showEmptyState(true);
        return;
    }
    
    showEmptyState(false);
    
    // Group updates by date
    const grouped = {};
    appState.filteredReleases.forEach(release => {
        if (!grouped[release.date]) {
            grouped[release.date] = [];
        }
        grouped[release.date].push(release);
    });
    
    let timelineHTML = '';
    
    // Render timeline groups
    for (const date in grouped) {
        const releasesInGroup = grouped[date];
        
        timelineHTML += `
            <div class="date-group">
                <div class="date-header">
                    <div class="date-dot"></div>
                    <span class="date-title">${date}</span>
                </div>
                <div class="date-cards-container">
                    ${releasesInGroup.map(release => renderCardHTML(release)).join('')}
                </div>
            </div>
        `;
    }
    
    elements.releasesTimeline.innerHTML = timelineHTML;
    
    // Re-create icons for the dynamically injected cards
    lucide.createIcons();
    
    // Bind listeners to card action buttons
    bindCardActions();
}

function renderCardHTML(release) {
    const cardClass = `release-card type-${release.type.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    
    // Check if the HTML clean string is populated, otherwise fall back to text
    const displayHTML = release.html || `<p>${release.text}</p>`;
    
    return `
        <div class="card-wrapper">
            <article class="${cardClass}" id="card-${release.id}">
                <div class="card-header">
                    <span class="type-badge">
                        <i data-lucide="${getCategoryIcon(release.type)}" style="width: 13px; height: 13px;"></i>
                        ${release.type}
                    </span>
                    <a href="${release.link}" target="_blank" rel="noopener noreferrer" class="btn-secondary" style="padding: 4px 10px; font-size: 11px;">
                        <i data-lucide="external-link" style="width: 11px; height: 11px;"></i>
                        Docs
                    </a>
                </div>
                <div class="card-content">
                    ${displayHTML}
                </div>
                <div class="card-footer">
                    <button class="btn-twitter btn-tweet-trigger" data-id="${release.id}">
                        <i data-lucide="twitter"></i>
                        <span>Draft Tweet</span>
                    </button>
                </div>
            </article>
        </div>
    `;
}

// Bind Actions on dynamically created cards
function bindCardActions() {
    const tweetButtons = elements.releasesTimeline.querySelectorAll('.btn-tweet-trigger');
    tweetButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            const releaseId = button.dataset.id;
            const release = appState.releases.find(r => r.id === releaseId);
            if (release) {
                openTweetComposer(release);
            }
        });
    });
}

// Twitter Modal Flow
function openTweetComposer(release) {
    appState.selectedRelease = release;
    appState.selectedStyle = 'announcement';
    
    // Reset Style Pill UI
    const styleBtns = elements.styleOptions.querySelectorAll('.style-btn');
    styleBtns.forEach(btn => btn.classList.remove('active'));
    elements.styleOptions.querySelector('[data-style="announcement"]').classList.add('active');
    
    // Set preview details
    elements.previewBadge.textContent = release.type;
    elements.previewDate.textContent = release.date;
    elements.previewText.textContent = release.text;
    
    // Set card wrapper borders to match the release type style
    const badgeClass = release.type.toLowerCase().replace(/[^a-z0-9]/g, '');
    elements.previewBadge.className = `type-badge`;
    elements.previewBadge.parentElement.parentElement.parentElement.className = `update-preview-box`;
    // Add custom styled borders
    elements.previewBadge.parentElement.parentElement.parentElement.style.borderLeftColor = getCategoryColor(release.type);
    
    // Generate and Set Tweet Draft
    generateTweetDraft();
    
    // Open Modal
    elements.tweetModal.classList.add('open');
    elements.tweetTextarea.focus();
    updateCharCount();
}

function handleStyleSelection(e) {
    const btn = e.target.closest('.style-btn');
    if (!btn) return;
    
    // Update active class
    const buttons = elements.styleOptions.querySelectorAll('.style-btn');
    buttons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    // Update state & regenerate draft
    appState.selectedStyle = btn.dataset.style;
    generateTweetDraft();
}

function generateTweetDraft() {
    const release = appState.selectedRelease;
    if (!release) return;
    
    let tweetText = '';
    const cleanDate = release.date;
    const cleanLink = release.link;
    const typeLabel = release.type.toUpperCase();
    
    // Smart text truncation to prevent hitting X limit
    // We target 280 characters limit: Text length + link length (counts as 23 chars on X) + hashtags
    // So we want to keep text around 130-150 characters
    
    switch(appState.selectedStyle) {
        case 'announcement':
            const summaryAnnounce = smartTruncate(release.text, 140);
            tweetText = `📢 BigQuery Update (${cleanDate}):\n\n${summaryAnnounce}\n\nRead more details:\n🔗 ${cleanLink}\n\n#BigQuery #GCP #DataEngineering`;
            break;
            
        case 'tech':
            const summaryTech = smartTruncate(release.text, 130);
            tweetText = `💻 BigQuery Tech Update [${typeLabel}]\n\n${summaryTech}\n\nSee full specs:\n👉 ${cleanLink}\n\n#BigQuery #GoogleCloud #DataEngineering`;
            break;
            
        case 'short':
            const summaryShort = smartTruncate(release.text, 110);
            tweetText = `⚡ BQ ${release.type} (${cleanDate}): ${summaryShort}\n${cleanLink}\n#BigQuery`;
            break;
    }
    
    elements.tweetTextarea.value = tweetText;
    updateCharCount();
}

function updateCharCount() {
    const text = elements.tweetTextarea.value;
    
    // Twitter/X counts all links as 23 characters
    const urlRegex = /https?:\/\/[^\s]+/g;
    const urls = text.match(urlRegex) || [];
    
    let rawLength = text.length;
    let urlLengthAdjustment = 0;
    
    urls.forEach(url => {
        rawLength -= url.length;
        urlLengthAdjustment += 23; // X link length standard
    });
    
    const xLength = rawLength + urlLengthAdjustment;
    
    elements.charCounter.textContent = `${xLength} / 280`;
    
    if (xLength > 280) {
        elements.charCounter.classList.add('error');
    } else {
        elements.charCounter.classList.remove('error');
    }
}

function shareOnTwitter() {
    const text = elements.tweetTextarea.value.trim();
    if (!text) return;
    
    // Open Twitter intent
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
    
    closeModal();
}

function closeModal() {
    elements.tweetModal.classList.remove('open');
    appState.selectedRelease = null;
}

// Helpers
function smartTruncate(text, maxLength) {
    if (text.length <= maxLength) return text;
    // Chop off at length
    let sub = text.substring(0, maxLength);
    // Align to the last space to avoid breaking a word
    const lastSpace = sub.lastIndexOf(' ');
    if (lastSpace > maxLength * 0.75) {
        sub = sub.substring(0, lastSpace);
    }
    return sub + '...';
}

function getCategoryIcon(type) {
    switch (type.toLowerCase()) {
        case 'feature': return 'sparkles';
        case 'announcement': return 'megaphone';
        case 'issue': return 'alert-circle';
        case 'deprecation': return 'trash-2';
        default: return 'info';
    }
}

function getCategoryColor(type) {
    // Return the variable colors mapped to hex codes for JavaScript canvas styling
    switch (type.toLowerCase()) {
        case 'feature': return '#10b981';
        case 'announcement': return '#3b82f6';
        case 'issue': return '#f43f5e';
        case 'deprecation': return '#f59e0b';
        default: return '#8b5cf6';
    }
}

function formatRelativeTime(date) {
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// View Controller functions
function showLoading(show) {
    elements.loadingContainer.style.display = show ? 'block' : 'none';
    if (show) {
        elements.releasesTimeline.style.display = 'none';
        elements.emptyState.style.display = 'none';
        elements.errorState.style.display = 'none';
    } else {
        elements.releasesTimeline.style.display = 'block';
    }
}

function showEmptyState(show) {
    elements.emptyState.style.display = show ? 'block' : 'none';
    if (show) {
        elements.releasesTimeline.style.display = 'none';
    }
}

function showError(show) {
    elements.errorState.style.display = show ? 'block' : 'none';
    if (show) {
        elements.releasesTimeline.style.display = 'none';
        elements.emptyState.style.display = 'none';
    }
}
