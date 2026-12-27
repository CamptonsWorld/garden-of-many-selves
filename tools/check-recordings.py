"""Check the Git index before commit and in CI. Never print private paths."""
import hashlib
from pathlib import PurePosixPath
import subprocess

# Length and SHA-256 identify known originals even under unrelated filenames.
PRIVATE = {
    (17182, "42a53dd486e590715e59cbedb4758dbac81682c322fe7a7410a93c22141b8f18"),
    (17858, "2e15cf32d69f126890e9393968e39171a4ad6f66c2b520f13045353687ec3fec"),
    (18894, "eb8672f1a167db5007e806b71e4f50d49a28de3f72349da81bc05546d43724c1"),
    (35191, "e4944efd13cc24a8accca2b24bfcf918e1db0f6c70669dcdc9ccdfab9580a434"),
    (36494, "fc414f371a92ea5b16f9e42debb1c22eac03c0ae7fa549aac0090418833c9eaf"),
    (37994, "cf5d96b1adca9d1096a5cb48cad36f3c02616c3631ecff7b2627e0135201c4c3"),
    (16106606, "6ab7e6c718b357ee26597f250b3bff81e14d22a29f2d99d5cf7d30b2c2bf6861"),
    (16426641, "7419788b5905383f1e6da63b25acc106a88df2553c7ecabe7b1cd08abe97aa9b"),
    (19379828, "089b8315a17fd7e36845fc593a8351dedb4b531de5ecdb0276b346f926ce49e5"),
    (23639339, "a8de91717189baaeecf27a76ee1c5be8224b8bb3716aae432d0f2f9b49688b0c"),
}
SIZES = {size for size, digest in PRIVATE}


def git(*args, data=None):
    return subprocess.check_output(['git', *args], input=data)


def check():
    blobs = set()
    for item in git('ls-files', '--stage', '-z', '--full-name').split(b'\0'):
        if not item:
            continue
        meta, path = item.split(b'\t', 1)
        mode, oid, stage = meta.split()
        name = PurePosixPath(path.decode(errors='replace').lower())
        if name.match('media/pile-*') or name.match('media/poster-*') or name.match('ui/thumbs/poster-*'):
            raise SystemExit('Reserved Oracle media path. Keep originals outside the repository.')
        if mode != b'160000':
            blobs.add(oid)

    sizes = git('cat-file', '--batch-check=%(objectname) %(objectsize)', data=b'\n'.join(blobs)+b'\n')
    for line in sizes.splitlines():
        oid, size = line.split()
        if int(size) in SIZES:
            digest = hashlib.sha256(git('cat-file', 'blob', oid)).hexdigest()
            if (int(size), digest) in PRIVATE:
                raise SystemExit('A protected Oracle asset was staged. Remove it before publishing.')
    print('No known Oracle originals or reserved media paths in the index.')


if __name__ == '__main__':
    check()
