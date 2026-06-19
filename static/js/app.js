document.addEventListener('DOMContentLoaded', () => {
    // State variables
    let allUpdates = [];
    let currentFilter = 'all';
    let searchQuery = '';

    // DOM Elements
    const feedContainer = document.getElementById('feed-container');
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = document.getElementById('refresh-icon');
    const themeToggle = document.getElementById('theme-toggle');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search');
    const filterPills = document.getElementById('filter-pills');
    
    // Modal DOM Elements
    const tweetModal = document.getElementById('tweet-modal');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCounter = document.getElementById('char-counter');
    const sendTweetBtn = document.getElementById('send-tweet-btn');
    const cancelTweetBtn = document.getElementById('cancel-tweet');
    const closeModalBtn = document.getElementById('close-modal');

    // Theme Management
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        themeToggle.innerHTML = '<i class="fa-solid fa-moon"></i>';
    }

    themeToggle.addEventListener('click', () => {
        if (document.body.classList.contains('dark-theme')) {
            document.body.classList.remove('dark-theme');
            document.body.classList.add('light-theme');
            themeToggle.innerHTML = '<i class="fa-solid fa-moon"></i>';
            localStorage.setItem('theme', 'light');
        } else {
            document.body.classList.remove('light-theme');
            document.body.classList.add('dark-theme');
            themeToggle.innerHTML = '<i class="fa-solid fa-sun"></i>';
            localStorage.setItem('theme', 'dark');
        }
    });

    // Helper: Parse XML Entry Content into sub-updates by category headers
    function parseEntryContent(entry) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = entry.content;
        
        const updates = [];
        let currentCategory = 'General';
        let currentHTML = [];
        
        const children = Array.from(tempDiv.children);
        if (children.length === 0) {
            updates.push({
                category: 'General',
                html: entry.content,
                text: tempDiv.textContent || tempDiv.innerText || '',
                date: entry.title,
                link: entry.link
            });
            return updates;
        }
        
        children.forEach((child) => {
            if (child.tagName === 'H3') {
                if (currentHTML.length > 0) {
                    const catDiv = document.createElement('div');
                    catDiv.innerHTML = currentHTML.join('');
                    updates.push({
                        category: currentCategory,
                        html: currentHTML.join(''),
                        text: cleanText(catDiv.textContent || catDiv.innerText || ''),
                        date: entry.title,
                        link: entry.link
                    });
                    currentHTML = [];
                }
                currentCategory = child.innerText.trim();
            } else {
                currentHTML.push(child.outerHTML);
            }
        });
        
        // Save the trailing sub-update
        if (currentHTML.length > 0) {
            const catDiv = document.createElement('div');
            catDiv.innerHTML = currentHTML.join('');
            updates.push({
                category: currentCategory,
                html: currentHTML.join(''),
                text: cleanText(catDiv.textContent || catDiv.innerText || ''),
                date: entry.title,
                link: entry.link
            });
        } else if (updates.length === 0) {
            updates.push({
                category: 'General',
                html: entry.content,
                text: cleanText(tempDiv.textContent || tempDiv.innerText || ''),
                date: entry.title,
                link: entry.link
            });
        }
        
        return updates;
    }

    // Helper: Clean extra whitespace/newlines
    function cleanText(text) {
        return text.replace(/\s+/g, ' ').trim();
    }

    // Render Skeletons
    function renderSkeletons() {
        feedContainer.innerHTML = '';
        for (let i = 0; i < 3; i++) {
            const skeletonGroup = document.createElement('div');
            skeletonGroup.className = 'skeleton-group';
            skeletonGroup.innerHTML = `
                <div class="skeleton-date"></div>
                <div class="skeleton-card"></div>
                <div class="skeleton-card" style="height: 6rem; margin-top: 0.5rem;"></div>
            `;
            feedContainer.appendChild(skeletonGroup);
        }
    }

    // Fetch Release Notes from Backend API
    async function fetchReleases() {
        refreshBtn.disabled = true;
        refreshIcon.classList.add('animate-spin');
        renderSkeletons();
        
        try {
            const response = await fetch('/api/releases');
            const data = await response.json();
            
            if (data.success) {
                allUpdates = [];
                data.entries.forEach(entry => {
                    const entryUpdates = parseEntryContent(entry);
                    allUpdates.push(...entryUpdates);
                });
                renderFeed();
            } else {
                renderError(data.error || 'Failed to fetch release notes.');
            }
        } catch (error) {
            renderError('Connection error while fetching release notes.');
        } finally {
            refreshBtn.disabled = false;
            refreshIcon.classList.remove('animate-spin');
        }
    }

    // Render Feed based on Filters and Search
    function renderFeed() {
        feedContainer.innerHTML = '';
        
        // Filter and Search logic
        const filtered = allUpdates.filter(update => {
            const matchesFilter = currentFilter === 'all' || 
                update.category.toLowerCase() === currentFilter;
            
            const matchesSearch = searchQuery === '' || 
                update.text.toLowerCase().includes(searchQuery) ||
                update.category.toLowerCase().includes(searchQuery) ||
                update.date.toLowerCase().includes(searchQuery);
                
            return matchesFilter && matchesSearch;
        });

        if (filtered.length === 0) {
            renderEmpty();
            return;
        }

        // Group filtered updates by Date
        const grouped = {};
        filtered.forEach(update => {
            if (!grouped[update.date]) {
                grouped[update.date] = [];
            }
            grouped[update.date].push(update);
        });

        // Render groups
        Object.entries(grouped).forEach(([date, updates]) => {
            const dateGroup = document.createElement('div');
            dateGroup.className = 'date-group';
            
            const dateHeader = document.createElement('div');
            dateHeader.className = 'date-header';
            dateHeader.innerHTML = `<i class="fa-regular fa-calendar"></i> ${date}`;
            dateGroup.appendChild(dateHeader);
            
            updates.forEach(update => {
                const card = document.createElement('div');
                card.className = 'update-card card';
                
                const catLower = update.category.toLowerCase();
                const badgeClass = ['feature', 'announcement', 'issue', 'deprecation'].includes(catLower) 
                    ? catLower 
                    : 'other';

                card.innerHTML = `
                    <div class="update-card-header">
                        <span class="type-badge ${badgeClass}">${update.category}</span>
                        <div class="update-actions">
                            <button class="action-btn tweet-btn" title="Tweet about this update">
                                <i class="fa-brands fa-x-twitter"></i>
                            </button>
                        </div>
                    </div>
                    <div class="update-content">
                        ${update.html}
                    </div>
                `;

                // Add tweet button action
                card.querySelector('.tweet-btn').addEventListener('click', () => {
                    openTweetComposer(update);
                });

                dateGroup.appendChild(card);
            });

            feedContainer.appendChild(dateGroup);
        });
    }

    // Render Empty State
    function renderEmpty() {
        feedContainer.innerHTML = `
            <div class="empty-state card">
                <i class="fa-solid fa-folder-open"></i>
                <h3>No updates found</h3>
                <p>Try resetting filters or changing your search terms.</p>
            </div>
        `;
    }

    // Render Error State
    function renderError(message) {
        feedContainer.innerHTML = `
            <div class="error-state card">
                <i class="fa-solid fa-circle-exclamation" style="color: var(--color-issue);"></i>
                <h3>Unable to load updates</h3>
                <p>${message}</p>
                <button class="btn btn-primary" id="retry-btn" style="margin-top: 1rem;">
                    <i class="fa-solid fa-arrows-rotate"></i> Retry
                </button>
            </div>
        `;
        document.getElementById('retry-btn').addEventListener('click', fetchReleases);
    }

    // Tweet Composer Modal Setup
    function openTweetComposer(update) {
        // Construct pre-populated text
        const title = `BigQuery Update (${update.date}): `;
        const tags = ` #BigQuery #GoogleCloud`;
        const link = update.link ? ` ${update.link}` : '';
        
        // Compute available length for snippet
        const maxSnippetLen = 280 - title.length - tags.length - link.length;
        
        let snippet = update.text;
        if (snippet.length > maxSnippetLen) {
            snippet = snippet.substring(0, maxSnippetLen - 3) + '...';
        }
        
        const fullTweet = `${title}${snippet}${link}${tags}`;
        
        tweetTextarea.value = fullTweet;
        updateCharCounter();
        
        tweetModal.style.display = 'flex';
        tweetTextarea.focus();
    }

    function closeTweetComposer() {
        tweetModal.style.display = 'none';
    }

    function updateCharCounter() {
        const len = tweetTextarea.value.length;
        charCounter.textContent = `${len}/280`;
        
        if (len > 280) {
            charCounter.style.color = 'var(--color-issue)';
            sendTweetBtn.disabled = true;
        } else {
            charCounter.style.color = 'var(--text-muted)';
            sendTweetBtn.disabled = false;
        }
    }

    // Event Listeners for Tweet Modal
    tweetTextarea.addEventListener('input', updateCharCounter);
    closeModalBtn.addEventListener('click', closeTweetComposer);
    cancelTweetBtn.addEventListener('click', closeTweetComposer);
    
    // Close modal when clicking background overlay
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetComposer();
        }
    });

    sendTweetBtn.addEventListener('click', () => {
        const tweetText = encodeURIComponent(tweetTextarea.value);
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${tweetText}`;
        window.open(twitterIntentUrl, '_blank');
        closeTweetComposer();
    });

    // Refresh click handler
    refreshBtn.addEventListener('click', fetchReleases);

    // Search Box Logic
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        if (searchQuery) {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }
        renderFeed();
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        renderFeed();
        searchInput.focus();
    });

    // Filter Pills Click Handlers
    filterPills.addEventListener('click', (e) => {
        const pill = e.target.closest('.pill');
        if (!pill) return;
        
        // Toggle active class
        filterPills.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        
        currentFilter = pill.dataset.type;
        renderFeed();
    });

    // Start App by fetching updates
    fetchReleases();
});
