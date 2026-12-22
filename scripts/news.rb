# Reads chess news feeds and writes headlines and links (never the articles) to a news.json file.
# Used by "Start Tempo.command" on a Mac and by the GitHub Pages workflow: ruby scripts/news.rb public/news.json
require 'net/http'; require 'json'; require 'time'; require 'cgi'
FEEDS = { 'Chess.com' => 'https://www.chess.com/rss/news', 'ChessBase' => 'https://en.chessbase.com/feed', 'Lichess' => 'https://lichess.org/@/Lichess/blog.atom', 'The Week in Chess' => 'https://theweekinchess.com/twic-rss-feed' }
def get(url, hops = 3)
  u = URI(url); r = Net::HTTP.start(u.host, u.port, use_ssl: true, open_timeout: 6, read_timeout: 8) { |h| h.get(u.request_uri, 'User-Agent' => 'Tempo chess site (headlines and links)') }
  return get(URI.join(url, r['location']).to_s, hops - 1) if r.is_a?(Net::HTTPRedirection) && hops > 0
  r.is_a?(Net::HTTPSuccess) ? r.body.dup.force_encoding('UTF-8').scrub : ''
end
def tidy(s) CGI.unescapeHTML(s.to_s.gsub(/<!\[CDATA\[|\]\]>/, '').gsub(/<[^>]+>/, '')).gsub('&apos;', "'").gsub(/&(rsquo|#8217);/, "\u2019").strip end
def when_(s) (Time.parse(s).to_f * 1000).to_i rescue 0 end
items = FEEDS.flat_map do |from, url|
  begin
    get(url).scan(/<(item|entry)[\s>](.*?)<\/\1>/m).first(12).map do |_, x|
      tag = ->(t) { x[/<#{t}[^>]*>(.*?)<\/#{t}>/m, 1] }; link = tidy(tag['link']); link = x[/<link[^>]*href="([^"]+)"/, 1].to_s if link.empty?
      { title: tidy(tag['title'])[0, 160], url: link, from: from, at: when_(tidy(tag['pubDate'] || tag['published'] || tag['updated'])) }
    end.select { |n| !n[:title].empty? && n[:url].start_with?('https://') }
  rescue StandardError then [] end
end
exit(0) if items.empty? # keep the old headlines rather than none
File.write(ARGV[0] || 'public/news.json', JSON.generate(items: items.sort_by { |n| -n[:at] }.first(40)))
puts "#{items.size} headlines"
