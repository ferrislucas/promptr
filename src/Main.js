import readline from 'readline'
import PromptrService from './services/PromptrService.js'
import CliState from './CliState.js'
import fs from 'fs'
import os from 'os'
import path from 'path'

export default class Main {
  
  static async call(argv) {
    CliState.init(argv, await this.getVersion())

    if (argv.length <= 2) {
      console.log("Usage: promptr -m <model> <input filepath(s)> -o <output filepath> -p \"Cleanup the code in this file\"");
      return -1
    }

    // Interactive mode
    if (CliState.isInteractive()) {
      await this.loopUntilUserExit()
      return 0
    }

    // Non-interactive mode
    let prompt = CliState.getPrompt() ?? ""
    if (/^https?:\/\//i.test(prompt)) {
      try {
        const response = await fetch(prompt)
        if (!response.ok) {
          console.error('Could not load prompt (HTTP ' + response.status + ')')
          return 1
        }
        prompt = await response.text()
      } catch (error) {
        console.error('Could not load prompt: ' + error.message)
        return 1
      }
    } else if (prompt) {
      const filePath = prompt.startsWith('~/') ? path.join(os.homedir(), prompt.slice(2)) : prompt
      // A prompt can also be literal text. Only infer a missing file for
      // explicit paths or a single token with a common prompt file suffix.
      const looksLikePath = path.isAbsolute(filePath) || /^\.\.?[/\\]/.test(prompt) ||
        /^\S+\.(txt|md)$/i.test(prompt)
      if (fs.existsSync(filePath) || looksLikePath) {
        try {
          prompt = fs.readFileSync(filePath, 'utf-8')
        } catch (error) {
          const reason = error.code === 'ENOENT' ? 'Prompt file not found' : 'Cannot read prompt file'
          console.error(reason + ': ' + prompt)
          return 1
        }
      }
    }
    return await PromptrService.call(prompt)
  }

  static async loopUntilUserExit() {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    })

    while (true) {
      let userInput = await this.getUserInput(rl);
      if (!userInput) continue
      if (userInput == 'exit' || userInput == "\q") break

      await PromptrService.call(userInput)
    }
    rl.close()
  }

  static async getUserInput(rl) {
    return new Promise(resolve => {
      rl.question('promptr# ', _input => {
        resolve(_input)
      })
    })
  }

  static async getVersion() {
    return "6.1.0"
  }
}
