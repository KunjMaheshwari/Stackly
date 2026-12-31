import { DSATemplate } from '../types/index.js';

export const DSA_TEMPLATES: DSATemplate[] = [
  {
    id: 'arrays',
    name: 'Arrays',
    category: 'Data Structures',
    description: 'Fast I/O array input reading, prefix sums, and sorting boilerplate.',
    code: `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        String line = br.readLine();
        if (line == null || line.isBlank()) {
            System.out.println("Provide array size n followed by n space-separated integers.");
            return;
        }
        int n = Integer.parseInt(line.trim());
        int[] nums = new int[n];
        StringTokenizer st = new StringTokenizer(br.readLine());
        for (int i = 0; i < n; i++) {
            nums[i] = Integer.parseInt(st.nextToken());
        }

        // Prefix sum example
        long[] prefix = new long[n + 1];
        for (int i = 0; i < n; i++) {
            prefix[i + 1] = prefix[i] + nums[i];
        }

        System.out.println("Array: " + Arrays.toString(nums));
        System.out.println("Total Sum: " + prefix[n]);
    }
}
`,
  },
  {
    id: 'strings',
    name: 'Strings',
    category: 'Data Structures',
    description: 'Frequency map, StringBuilder, and character processing starter.',
    code: `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        String s = br.readLine();
        if (s == null) return;

        int[] freq = new int[128];
        for (char c : s.toCharArray()) {
            if (c < 128) freq[c]++;
        }

        StringBuilder sb = new StringBuilder(s).reverse();
        System.out.println("Length: " + s.length());
        System.out.println("Reversed: " + sb);
    }
}
`,
  },
  {
    id: 'linked-lists',
    name: 'Linked Lists',
    category: 'Data Structures',
    description: 'Singly Linked List node definition, builder, and reversal template.',
    code: `import java.util.*;

public class Main {
    static class ListNode {
        int val;
        ListNode next;
        ListNode(int val) { this.val = val; }
        ListNode(int val, ListNode next) { this.val = val; this.next = next; }
    }

    static ListNode buildList(int[] values) {
        ListNode dummy = new ListNode(0);
        ListNode curr = dummy;
        for (int v : values) {
            curr.next = new ListNode(v);
            curr = curr.next;
        }
        return dummy.next;
    }

    static ListNode reverse(ListNode head) {
        ListNode prev = null, curr = head;
        while (curr != null) {
            ListNode next = curr.next;
            curr.next = prev;
            prev = curr;
            curr = next;
        }
        return prev;
    }

    static void printList(ListNode head) {
        StringBuilder sb = new StringBuilder();
        while (head != null) {
            sb.append(head.val);
            if (head.next != null) sb.append(" -> ");
            head = head.next;
        }
        System.out.println(sb);
    }

    public static void main(String[] args) {
        ListNode head = buildList(new int[]{1, 2, 3, 4, 5});
        printList(head);
        head = reverse(head);
        printList(head);
    }
}
`,
  },
  {
    id: 'binary-trees',
    name: 'Binary Trees',
    category: 'Trees',
    description: 'TreeNode definition, level-order construction, and DFS/BFS traversals.',
    code: `import java.util.*;

public class Main {
    static class TreeNode {
        int val;
        TreeNode left, right;
        TreeNode(int val) { this.val = val; }
    }

    static TreeNode buildTree(Integer[] arr) {
        if (arr.length == 0 || arr[0] == null) return null;
        TreeNode root = new TreeNode(arr[0]);
        Queue<TreeNode> q = new LinkedList<>();
        q.offer(root);
        int i = 1;
        while (!q.isEmpty() && i < arr.length) {
            TreeNode curr = q.poll();
            if (i < arr.length && arr[i] != null) {
                curr.left = new TreeNode(arr[i]);
                q.offer(curr.left);
            }
            i++;
            if (i < arr.length && arr[i] != null) {
                curr.right = new TreeNode(arr[i]);
                q.offer(curr.right);
            }
            i++;
        }
        return root;
    }

    static void inorder(TreeNode node, List<Integer> out) {
        if (node == null) return;
        inorder(node.left, out);
        out.add(node.val);
        inorder(node.right, out);
    }

    public static void main(String[] args) {
        TreeNode root = buildTree(new Integer[]{1, 2, 3, 4, 5, null, 6});
        List<Integer> res = new ArrayList<>();
        inorder(root, res);
        System.out.println("Inorder: " + res);
    }
}
`,
  },
  {
    id: 'graphs',
    name: 'Graphs',
    category: 'Graphs',
    description: 'Adjacency list representation with BFS and DFS traversal.',
    code: `import java.util.*;

public class Main {
    static List<Integer> bfs(int start, int n, List<List<Integer>> adj) {
        boolean[] visited = new boolean[n];
        Queue<Integer> queue = new ArrayDeque<>();
        List<Integer> order = new ArrayList<>();
        visited[start] = true;
        queue.offer(start);

        while (!queue.isEmpty()) {
            int u = queue.poll();
            order.add(u);
            for (int v : adj.get(u)) {
                if (!visited[v]) {
                    visited[v] = true;
                    queue.offer(v);
                }
            }
        }
        return order;
    }

    public static void main(String[] args) {
        int n = 5;
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());

        int[][] edges = {{0, 1}, {0, 2}, {1, 3}, {2, 4}};
        for (int[] e : edges) {
            adj.get(e[0]).add(e[1]);
            adj.get(e[1]).add(e[0]);
        }

        System.out.println("BFS from 0: " + bfs(0, n, adj));
    }
}
`,
  },
  {
    id: 'binary-search',
    name: 'Binary Search',
    category: 'Algorithms',
    description: 'Standard binary search and lower-bound / upper-bound templates.',
    code: `public class Main {
    static int lowerBound(int[] nums, int target) {
        int lo = 0, hi = nums.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] < target) {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        return lo;
    }

    public static void main(String[] args) {
        int[] nums = {1, 3, 5, 7, 9, 11};
        int target = 7;
        int idx = lowerBound(nums, target);
        System.out.println("Lower bound index for " + target + ": " + idx);
    }
}
`,
  },
  {
    id: 'dynamic-programming',
    name: 'Dynamic Programming',
    category: 'Algorithms',
    description: 'Top-down memoization and bottom-up tabulation starter.',
    code: `import java.util.*;

public class Main {
    static int solve(int[] coins, int amount) {
        int[] dp = new int[amount + 1];
        Arrays.fill(dp, amount + 1);
        dp[0] = 0;

        for (int a = 1; a <= amount; a++) {
            for (int c : coins) {
                if (a >= c) {
                    dp[a] = Math.min(dp[a], dp[a - c] + 1);
                }
            }
        }
        return dp[amount] > amount ? -1 : dp[amount];
    }

    public static void main(String[] args) {
        int[] coins = {1, 2, 5};
        int amount = 11;
        System.out.println("Min coins: " + solve(coins, amount));
    }
}
`,
  },
  {
    id: 'backtracking',
    name: 'Backtracking',
    category: 'Algorithms',
    description: 'Subsets / combinations / permutations recursive backtracking template.',
    code: `import java.util.*;

public class Main {
    static void backtrack(int start, int[] nums, List<Integer> path, List<List<Integer>> result) {
        result.add(new ArrayList<>(path));
        for (int i = start; i < nums.length; i++) {
            path.add(nums[i]);
            backtrack(i + 1, nums, path, result);
            path.remove(path.size() - 1);
        }
    }

    public static void main(String[] args) {
        int[] nums = {1, 2, 3};
        List<List<Integer>> result = new ArrayList<>();
        backtrack(0, nums, new ArrayList<>(), result);
        System.out.println("Subsets: " + result);
    }
}
`,
  },
  {
    id: 'sliding-window',
    name: 'Sliding Window',
    category: 'Patterns',
    description: 'Variable-size sliding window template for subarray/substring problems.',
    code: `import java.util.*;

public class Main {
    static int longestUniqueSubstring(String s) {
        Map<Character, Integer> lastSeen = new HashMap<>();
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            if (lastSeen.containsKey(c) && lastSeen.get(c) >= left) {
                left = lastSeen.get(c) + 1;
            }
            lastSeen.put(c, right);
            best = Math.max(best, right - left + 1);
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println("Longest unique length: " + longestUniqueSubstring("abcabcbb"));
    }
}
`,
  },
  {
    id: 'two-pointers',
    name: 'Two Pointers',
    category: 'Patterns',
    description: 'Converging two-pointer pattern on sorted arrays.',
    code: `import java.util.*;

public class Main {
    static int[] twoSumSorted(int[] nums, int target) {
        int left = 0, right = nums.length - 1;
        while (left < right) {
            int sum = nums[left] + nums[right];
            if (sum == target) return new int[]{left, right};
            if (sum < target) left++;
            else right--;
        }
        return new int[]{-1, -1};
    }

    public static void main(String[] args) {
        int[] nums = {2, 7, 11, 15};
        System.out.println("Indices: " + Arrays.toString(twoSumSorted(nums, 9)));
    }
}
`,
  },
  {
    id: 'stack',
    name: 'Stack',
    category: 'Data Structures',
    description: 'Monotonic stack template using ArrayDeque.',
    code: `import java.util.*;

public class Main {
    static int[] nextGreaterElement(int[] nums) {
        int n = nums.length;
        int[] result = new int[n];
        Arrays.fill(result, -1);
        Deque<Integer> stack = new ArrayDeque<>();

        for (int i = 0; i < n; i++) {
            while (!stack.isEmpty() && nums[stack.peek()] < nums[i]) {
                result[stack.pop()] = nums[i];
            }
            stack.push(i);
        }
        return result;
    }

    public static void main(String[] args) {
        int[] nums = {2, 1, 2, 4, 3};
        System.out.println("Next Greater: " + Arrays.toString(nextGreaterElement(nums)));
    }
}
`,
  },
  {
    id: 'queue',
    name: 'Queue',
    category: 'Data Structures',
    description: 'FIFO queue and monotonic deque template using ArrayDeque.',
    code: `import java.util.*;

public class Main {
    static int[] slidingWindowMax(int[] nums, int k) {
        int n = nums.length;
        int[] ans = new int[n - k + 1];
        Deque<Integer> dq = new ArrayDeque<>();

        for (int i = 0; i < n; i++) {
            while (!dq.isEmpty() && dq.peekFirst() <= i - k) dq.pollFirst();
            while (!dq.isEmpty() && nums[dq.peekLast()] <= nums[i]) dq.pollLast();
            dq.offerLast(i);
            if (i >= k - 1) ans[i - k + 1] = nums[dq.peekFirst()];
        }
        return ans;
    }

    public static void main(String[] args) {
        int[] nums = {1, 3, -1, -3, 5, 3, 6, 7};
        System.out.println("Window Max: " + Arrays.toString(slidingWindowMax(nums, 3)));
    }
}
`,
  },
  {
    id: 'heap',
    name: 'Heap',
    category: 'Data Structures',
    description: 'Min-heap and max-heap PriorityQueue template for Top-K problems.',
    code: `import java.util.*;

public class Main {
    static int kthLargest(int[] nums, int k) {
        PriorityQueue<Integer> minHeap = new PriorityQueue<>();
        for (int num : nums) {
            minHeap.offer(num);
            if (minHeap.size() > k) {
                minHeap.poll();
            }
        }
        return minHeap.peek();
    }

    public static void main(String[] args) {
        int[] nums = {3, 2, 1, 5, 6, 4};
        System.out.println("2nd largest: " + kthLargest(nums, 2));
    }
}
`,
  },
];
