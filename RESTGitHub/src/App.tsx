import { useState, useRef, useCallback, useEffect } from 'react';
import axios from 'axios';
import './App.css';

type Repository = {
  id: number;
  full_name: string;
  html_url: string;
  description: string;
  stargazers_count: number;
  language: string;
  forks_count: number;
  updated_at: string;
  owner: {
    avatar_url: string;
  };
};

type SearchCache = {
  [key: string]: {
    repos: Repository[];
    totalCount: number;
    timestamp: number;
  };
};

// Кэш на 5 минут
const CACHE_DURATION = 5 * 60 * 1000;

function App() {
  const [keyword, setKeyword] = useState<string>('');
  const [repos, setRepos] = useState<Repository[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [searchCache, setSearchCache] = useState<SearchCache>({});
  const inputRef = useRef<HTMLInputElement>(null);

  // Очистка устаревшего кэша
  useEffect(() => {
    const now = Date.now();
    const cleanedCache = { ...searchCache };
    Object.keys(cleanedCache).forEach(key => {
      if (now - cleanedCache[key].timestamp > CACHE_DURATION) {
        delete cleanedCache[key];
      }
    });
    setSearchCache(cleanedCache);
  }, []);

  const searchRepos = useCallback(async (searchKeyword: string, pageNum: number = 1, isNewSearch: boolean = true) => {
    if (!searchKeyword.trim()) return;

    const cacheKey = `${searchKeyword}-${pageNum}`;
    const cached = searchCache[cacheKey];
    
    // Проверяем кэш
    if (cached && (Date.now() - cached.timestamp < CACHE_DURATION)) {
      if (isNewSearch) {
        setRepos(cached.repos);
        setTotalCount(cached.totalCount);
      } else {
        setRepos(prev => [...prev, ...cached.repos]);
      }
      setHasMore(pageNum * 10 < cached.totalCount);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await axios.get<{
        items: Repository[];
        total_count: number;
      }>(
        `https://api.github.com/search/repositories?q=${encodeURIComponent(searchKeyword)}&sort=stars&order=desc&page=${pageNum}&per_page=10`
      );

      const newRepos = response.data.items;
      const total = response.data.total_count;

      // Сохраняем в кэш
      setSearchCache(prev => ({
        ...prev,
        [cacheKey]: {
          repos: newRepos,
          totalCount: total,
          timestamp: Date.now()
        }
      }));

      if (isNewSearch) {
        setRepos(newRepos);
        setTotalCount(total);
        setPage(1);
      } else {
        setRepos(prev => [...prev, ...newRepos]);
        setPage(pageNum);
      }

      setHasMore(pageNum * 10 < total);
      
      // GitHub API ограничение - максимум 1000 результатов
      if (total > 1000) {
        console.info('GitHub API returns maximum 1000 results');
      }

    } catch (err: any) {
      if (err.response?.status === 403) {
        setError('API rate limit exceeded. Please try again later.');
      } else if (err.response?.status === 422) {
        setError('Invalid search query. Please try different keywords.');
      } else {
        setError('Failed to fetch repositories. Please try again.');
      }
      console.error('Error fetching repositories:', err);
    } finally {
      setLoading(false);
    }
  }, [searchCache]);

  const handleSearch = useCallback(async (): Promise<void> => {
    if (!keyword.trim()) {
      setError('Please enter a search keyword');
      return;
    }

    await searchRepos(keyword, 1, true);
  }, [keyword, searchRepos]);

  const loadMore = useCallback((): void => {
    if (!loading && hasMore) {
      searchRepos(keyword, page + 1, false);
    }
  }, [loading, hasMore, keyword, page, searchRepos]);

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const handleClear = (): void => {
    setKeyword('');
    setRepos([]);
    setError('');
    setPage(1);
    setTotalCount(0);
    setHasMore(false);
    inputRef.current?.focus();
  };

  const handleSuggestionClick = (suggestion: string): void => {
    setKeyword(suggestion);
    inputRef.current?.focus();
    // Автоматический поиск при клике на suggestion
    setTimeout(() => {
      searchRepos(suggestion, 1, true);
    }, 100);
  };

  // Форматирование даты
  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div className="app">
      <div className="header">
        <h1>GitHub Repository Search</h1>
        <p className="subtitle">Discover amazing repositories on GitHub</p>
      </div>

      <div className="main-content">
        <div className="search-section">
          <div className="search-container">
            <div className="search-box">
              <div className="input-wrapper">
                <input
                  ref={inputRef}
                  type="text"
                  value={keyword}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setKeyword(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Enter technology, framework, or keyword..."
                  className="search-input"
                />
                {keyword && (
                  <button 
                    onClick={handleClear}
                    className="clear-button"
                    aria-label="Clear search"
                  >
                    ×
                  </button>
                )}
              </div>
              <button 
                onClick={handleSearch} 
                disabled={loading || !keyword.trim()}
                className="search-button"
              >
                {loading ? (
                  <>
                    <span className="button-spinner"></span>
                    Searching...
                  </>
                ) : (
                  'Search'
                )}
              </button>
            </div>

            {error && <div className="error-message">{error}</div>}
          </div>
        </div>

        <div className="content-area">
          {loading && page === 1 ? (
            <div className="loading-state">
              <div className="spinner"></div>
              <p>Searching repositories...</p>
            </div>
          ) : repos.length > 0 ? (
            <div className="results-section">
              <div className="results-header">
                <h2>Search Results</h2>
                <span className="results-count">
                  {totalCount > 1000 ? '1000+' : totalCount.toLocaleString()} repositories found
                  {totalCount > 1000 && ' (GitHub API limit)'}
                </span>
              </div>
              
              <div className="repos-grid">
                {repos.map((repo) => (
                  <div key={repo.id} className="repo-card">
                    <div className="repo-header">
                      <img 
                        src={repo.owner.avatar_url} 
                        alt={`${repo.owner} avatar`}
                        className="repo-avatar"
                      />
                      <h3 className="repo-title">
                        <a 
                          href={repo.html_url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="repo-link"
                        >
                          {repo.full_name}
                        </a>
                      </h3>
                    </div>
                    
                    {repo.description && (
                      <p className="repo-description">{repo.description}</p>
                    )}
                    
                    <div className="repo-meta">
                      <div className="repo-stats">
                        {repo.language && (
                          <span className="repo-language">
                            <span className="language-color"></span>
                            {repo.language}
                          </span>
                        )}
                        <span className="repo-stars">
                          ⭐ {repo.stargazers_count.toLocaleString()}
                        </span>
                        <span className="repo-forks">
                          🍴 {repo.forks_count.toLocaleString()}
                        </span>
                      </div>
                      <span className="repo-updated">
                        Updated {formatDate(repo.updated_at)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {hasMore && (
                <div className="load-more-section">
                  <button 
                    onClick={loadMore} 
                    disabled={loading}
                    className="load-more-button"
                  >
                    {loading ? (
                      <>
                        <span className="button-spinner"></span>
                        Loading...
                      </>
                    ) : (
                      'Load More'
                    )}
                  </button>
                  <p className="load-more-info">
                    Showing {repos.length} of {totalCount > 1000 ? '1000+' : totalCount} repositories
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">🚀</div>
              <h3>Ready to Explore GitHub?</h3>
              <p>Start by searching for repositories using technologies, frameworks, or keywords</p>
              
              <div className="suggestions">
                <p className="suggestions-title">Popular searches:</p>
                <div className="suggestion-tags">
                  {['react', 'typescript', 'vue', 'nodejs', 'python', 'machine learning'].map((tag) => (
                    <button
                      key={tag}
                      onClick={() => handleSuggestionClick(tag)}
                      className="suggestion-tag"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;